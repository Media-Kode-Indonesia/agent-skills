---
name: ci-cd-and-automation
description: Builds and secures CI/CD pipelines in GitHub Actions or similar runners. Use when setting up or modifying build, test, and deployment pipelines or workflow files. Use when automating quality gates and required checks before merge on every pull request, running database containers or browser tests (Playwright, Cypress) in CI, cutting pipeline run time with caching and sharding, or configuring Dependabot. Use when hardening workflows (token permissions, actions pinned to commit SHAs, secrets on fork pull requests), feeding CI failures back to an agent, or wiring deploy jobs with approvals and a rollback workflow.
---

# CI/CD and Automation

## Overview

Automate quality gates so that no change reaches production without passing tests, lint, type checking, and build. CI/CD is the enforcement mechanism for every other skill: it catches what humans and agents miss, consistently, on every change. The pipeline also holds repository secrets and deploy rights, so it is part of your attack surface and gets the same review as application code.

**Shift Left:** Catch problems as early in the pipeline as possible. A bug caught in linting costs minutes; the same bug caught in production costs hours. Move checks upstream: static analysis before tests, tests before staging, staging before production.

**Faster is Safer:** Smaller batches and more frequent releases reduce risk. A deployment with 3 changes is easier to debug than one with 30.

## When to Use

- Setting up a new project's CI pipeline
- Adding or modifying automated checks
- Configuring deployment pipelines, approvals, and rollback workflows
- Reviewing or hardening workflow files (token permissions, pinned actions, secrets)
- Debugging CI failures or speeding up a slow pipeline

**Hand off to another skill when:**
- Deciding rollout percentages, feature flags, or when to roll back → `shipping-and-launch`
- Triaging a vulnerable dependency or a leaked secret → `security-and-hardening`
- A test fails in CI and the cause is unknown → `debugging-and-error-recovery`

## Process

1. **Run the gates locally first.** CI should call the project's own scripts (`npm ci`, `npm run lint`, `npm test`, `npm run build`), not commands that exist only in YAML. Run them locally and confirm they pass.
2. **Write the workflow from the baseline below:** explicit `permissions`, `timeout-minutes`, `concurrency`, and `persist-credentials: false`.
3. **Lint the workflow before pushing:** `actionlint` for syntax and expressions, `zizmor` for security issues (template injection, excessive permissions, unpinned actions).
4. **Prove each gate can fail.** On a throwaway branch, break a test or a lint rule and confirm the run goes red and the PR is blocked. A gate you have never seen fail is not a gate.
5. **Make the checks required** in branch protection or a ruleset (see [PR Checks](#pr-checks) for the path-filter trap).
6. **Measure the run time.** If the pipeline exceeds 10 minutes, apply [CI Optimization](#ci-optimization).

## The Quality Gate Pipeline

Every change goes through these gates before merge. Independent gates run as parallel jobs, but no gate is optional:

```
Pull Request Opened
    │
    ▼
┌─────────────────┐
│   LINT CHECK     │  eslint, prettier
│   TYPE CHECK     │  tsc --noEmit
│   UNIT TESTS     │  jest/vitest
│   BUILD          │  npm run build
│   INTEGRATION    │  API/DB tests
│   E2E (optional) │  Playwright/Cypress
│   SECURITY AUDIT │  npm audit (see security-and-hardening)
│   BUNDLE SIZE    │  size-limit check
└─────────────────┘
    │ all pass
    ▼
  Ready for review
```

**No gate can be skipped.** If lint fails, fix lint; don't disable the rule. If a test fails, fix the code; don't skip the test.

## GitHub Actions Configuration

Examples use major-version tags for readability. In real workflows, pin every action to a full commit SHA with the version in a comment (`uses: actions/checkout@<40-character SHA> # v6.x.y`), or commit a workflow lockfile, and let Dependabot update the pins (see [Workflow Security](#workflow-security)). Use current major versions: `@v4` of `checkout` and `setup-node` targets Node 20, which GitHub Actions removed in September 2026; runners force those actions onto Node 24 and annotate every run with a deprecation warning.

### Basic CI Pipeline

```yaml
# .github/workflows/ci.yml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read          # least privilege for the GITHUB_TOKEN

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

jobs:
  quality:
    runs-on: ubuntu-latest
    timeout-minutes: 15   # the default is 360
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false

      - uses: actions/setup-node@v6
        with:
          node-version: '24'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: Type check
        run: npx tsc --noEmit

      - name: Test
        run: npm test -- --coverage

      - name: Build
        run: npm run build
```

### With Database Integration Tests

```yaml
  integration:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    services:
      postgres:
        image: postgres:18
        env:
          POSTGRES_DB: testdb
          POSTGRES_USER: ci_user
          POSTGRES_PASSWORD: ci_only_password   # throwaway container, reachable only from this job
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    env:
      DATABASE_URL: postgresql://ci_user:ci_only_password@localhost:5432/testdb
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: '24'
          cache: 'npm'
      - run: npm ci
      - name: Run migrations
        run: npx prisma migrate deploy
      - name: Integration tests
        run: npm run test:integration
```

> **Don't put a service container's password in a repository secret.** Repository secrets are not passed to workflows triggered by pull requests from forks, and Dependabot runs only receive Dependabot secrets. The password then expands to an empty string, and the `postgres` image refuses to start without one ("superuser password is not specified"), so integration tests fail on exactly those PRs. A literal value is fine for a database that exists only inside the job; it protects nothing else. Keep real credentials in secrets.

### E2E Tests

```yaml
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    strategy:
      fail-fast: false
      matrix:
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: '24'
          cache: 'npm'
      - run: npm ci
      - name: Install Playwright
        run: npx playwright install --with-deps chromium
      - name: Build
        run: npm run build
      - name: Run E2E tests
        run: npx playwright test --shard=${{ matrix.shard }}/4
      - uses: actions/upload-artifact@v6
        if: failure()
        with:
          name: playwright-report-${{ matrix.shard }}
          path: playwright-report/
```

## Workflow Security

Workflows run with repository secrets and a token that can write to the repository. Treat a workflow file like code with production access:

- **Set `permissions` explicitly.** Start every workflow with `permissions: contents: read` and grant more per job only where needed (`pull-requests: write`, `id-token: write`). Without the key, the token gets the repository's default, which is read-write for organizations and repositories created before February 2023 unless an admin changed it.
- **Pin actions to commit SHAs.** Tags are mutable. In March 2025 the `tj-actions/changed-files` tags were repointed to a malicious commit that printed CI secrets into workflow logs (CVE-2025-30066); workflows pinned to a SHA were not affected. Organizations can enforce SHA pinning through the allowed-actions policy. GitHub also offers workflow lockfiles (`.github/workflows/actions.lock`), generally available since October 2026. Keep pins current with Dependabot's `github-actions` ecosystem.
- **Never put `${{ }}` expressions with untrusted input inside `run:`.** PR titles, branch names, issue bodies, and `workflow_dispatch` inputs are interpolated into the shell script before it runs. Pass them through `env:` and quote the variable:

  ```yaml
  - name: Roll back
    env:
      DEPLOYMENT: ${{ inputs.deployment }}
    run: ./scripts/rollback.sh "$DEPLOYMENT"
  ```

- **Don't run PR code with secrets.** `pull_request_target` and `workflow_run` run with the base repository's secrets; checking out and executing the PR's head in them hands those secrets to any fork. Use `pull_request` for anything that runs PR code.
- **`persist-credentials: false` on checkout** keeps the token out of `.git/config`, where a later step or an uploaded artifact could expose it.
- **Prefer OIDC to stored cloud keys.** With `id-token: write`, the job exchanges a short-lived token with AWS, GCP, or Azure instead of keeping a long-lived key in secrets. Pass secrets to commands through `env:`, not command-line arguments.

Running `zizmor` on this skill's previous examples reported 57 findings (15 high, 17 medium; template injection, excessive permissions, persisted credentials, unpinned actions). The examples above leave only the unpinned-tag findings, explained at the top of this section.

## Feeding CI Failures Back to Agents

The power of CI with AI agents is the feedback loop. When CI fails:

```
CI fails
    │
    ▼
Fetch the failing step's log (gh run view <run-id> --log-failed)
    │
    ▼
Reproduce it locally with the same command and Node version
    │
    ▼
Fix, run the same command locally until it passes, then push
```

**Key patterns:**

```
Lint failure → Agent runs `npm run lint -- --fix`, reviews the diff, commits
Type error  → Agent reads the error location and fixes the type
Test failure → Agent follows debugging-and-error-recovery skill
Build error → Agent checks config and dependencies
```

Note the `--`: `npm run lint --fix` is read by npm itself and the script receives no arguments, so nothing gets fixed.

Don't re-run a failed job hoping for green. A failure that disappears on re-run is a flaky test; record it and fix it.

## Deployment Pipelines

The rollout strategy itself (feature flags, staged percentages, rollback thresholds) lives in `shipping-and-launch`. CI's job is to make those steps automatic, gated, and reversible.

### Preview Deployments

Every PR gets a preview deployment for manual testing. Fork PRs receive no secrets, so previews for them need a separate, reviewed path.

```yaml
deploy-preview:
  runs-on: ubuntu-latest
  if: github.event_name == 'pull_request'
  steps:
    - uses: actions/checkout@v6
      with:
        persist-credentials: false
    - name: Deploy preview
      env:
        DEPLOY_TOKEN: ${{ secrets.PREVIEW_DEPLOY_TOKEN }}
      run: ./scripts/deploy-preview.sh
```

### Production Deploys

```yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: deploy-production
  cancel-in-progress: false   # never cancel a deploy halfway
jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    environment: production   # required reviewers and environment-scoped secrets
    permissions:
      contents: read
      id-token: write         # OIDC
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - name: Deploy
        run: ./scripts/deploy.sh
```

- **`environment: production`** adds required reviewers and secrets that only this job can read.
- **A shared `concurrency` group** keeps two deploys, or a deploy and a rollback, from running at once.
- **Deploy the artifact that passed CI.** Don't rebuild from source with different inputs.

### Rollback Workflow

Every deployment needs a rollback that runs without a code change:

```yaml
name: Rollback
on:
  workflow_dispatch:
    inputs:
      deployment:
        description: 'Deployment URL or ID to promote back to production'
        required: true
permissions:
  contents: read
concurrency:
  group: deploy-production
  cancel-in-progress: false
jobs:
  rollback:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    environment: production
    steps:
      - name: Roll back
        env:
          DEPLOYMENT: ${{ inputs.deployment }}   # via env, never ${{ }} inside run
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
        run: ./scripts/rollback.sh "$DEPLOYMENT"
```

Run it once in staging before you need it in production.

## Environment Management

```
.env.example       → Committed (template for developers)
.env                → NOT committed (local development)
.env.test           → Committed (test environment, no real secrets)
CI secrets          → Stored in GitHub Secrets / vault, scoped to environments
Production secrets  → Stored in deployment platform / vault, or replaced by OIDC
```

CI should never have production secrets outside the production deploy job.

## Automation Beyond CI

### Dependabot / Renovate

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7       # version-update PRs wait until a release is a week old
    open-pull-requests-limit: 5
  - package-ecosystem: github-actions   # keeps action versions and SHA pins current
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
```

A cooldown gives the community time to catch a compromised release before it reaches your lockfile. Since July 2026 Dependabot applies a 3-day cooldown to version updates by default; set a longer one explicitly if you want it. Security updates are never delayed.

### Build Cop Role

Designate someone responsible for keeping CI green. When the build breaks, the Build Cop's job is to fix or revert, not the person whose change caused the break. This prevents broken builds from accumulating while everyone assumes someone else will fix it.

### PR Checks

- **Required reviews:** At least 1 approval before merge
- **Required status checks:** CI must pass before merge
- **Branch protection:** No force-pushes to main
- **Auto-merge or merge queue:** Merge when checks pass; a merge queue needs the `merge_group` trigger in every required workflow
- **Path filters and required checks don't mix.** A workflow skipped by `paths:` never reports, so its required check stays "Pending" and blocks the merge. Either don't path-filter required workflows, or filter inside the job and make one always-running job the required check.

## CI Optimization

When the pipeline exceeds 10 minutes, apply these strategies in order of impact:

```
Slow CI pipeline?
├── Cache dependencies
│   └── setup-node's cache option caches npm's download cache (~/.npm), not node_modules;
│       npm ci then installs from it without network downloads
├── Cancel superseded runs
│   └── concurrency with cancel-in-progress on pull requests
├── Run jobs in parallel
│   └── Split lint, typecheck, test, build into separate parallel jobs
├── Only run what changed
│   └── Path filters for non-required workflows (see PR Checks for required ones)
├── Shard slow suites
│   └── Matrix + --shard (Playwright, Jest, Vitest), as in the E2E example
├── Optimize the test suite
│   └── Remove slow tests from the critical path, run them on a schedule instead
└── Use larger runners
    └── GitHub-hosted larger runners or self-hosted for CPU-heavy builds
```

**Example: parallel jobs**
```yaml
permissions:
  contents: read

jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
        with: { persist-credentials: false }
      - uses: actions/setup-node@v6
        with: { node-version: '24', cache: 'npm' }
      - run: npm ci
      - run: npm run lint

  typecheck:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
        with: { persist-credentials: false }
      - uses: actions/setup-node@v6
        with: { node-version: '24', cache: 'npm' }
      - run: npm ci
      - run: npx tsc --noEmit

  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v6
        with: { persist-credentials: false }
      - uses: actions/setup-node@v6
        with: { node-version: '24', cache: 'npm' }
      - run: npm ci
      - run: npm test -- --coverage
```

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "CI is too slow" | Optimize the pipeline (see CI Optimization above), don't skip it. A 5-minute pipeline prevents hours of debugging. |
| "This change is trivial, skip CI" | Trivial changes break builds. CI is fast for trivial changes anyway. |
| "The test is flaky, just re-run" | Flaky tests mask real bugs and waste everyone's time. Fix the flakiness. |
| "We'll add CI later" | Projects without CI accumulate broken states. Set it up on day one. |
| "Manual testing is enough" | Manual testing doesn't scale and isn't repeatable. Automate what you can. |
| "It's only workflow YAML, it doesn't need review" | Workflows hold secrets and a token that can push. A template injection in a `run:` line is code execution with those rights. |
| "`@v4` is pinned" | Tags move. The tj-actions compromise repointed existing tags; only SHA pins were safe. |
| "Put the test database password in a secret to be safe" | Fork and Dependabot PRs get an empty value, and the database container fails to start. A throwaway password inside the job protects nothing. |

## Red Flags

- No CI pipeline in the project
- CI failures ignored or silenced
- Tests disabled in CI to make the pipeline pass
- No `permissions:` block, or `permissions: write-all`
- Third-party actions referenced by tag or branch instead of a commit SHA
- `${{ github.event.* }}` or `${{ inputs.* }}` inside a `run:` script
- `pull_request_target` or `workflow_run` workflows that check out and run PR code
- Jobs without `timeout-minutes`, or deploy jobs without a shared `concurrency` group
- A required check on a path-filtered workflow
- Node 20 deprecation warnings in run annotations left unaddressed
- Production deploys without staging verification or a rollback workflow
- Secrets stored in code or CI config files (not secrets manager), or passed as command-line arguments
- Long CI times with no optimization effort

## Verification

After setting up or modifying CI:

- [ ] All quality gates are present (lint, types, tests, build, audit)
- [ ] Pipeline runs on every PR and push to main
- [ ] Each gate was seen failing on a deliberate break, and the failure blocked the merge
- [ ] Failures block merge (required checks configured; none of them path-filtered)
- [ ] `actionlint` passes and `zizmor` reports no findings except documented ones
- [ ] Every workflow sets `permissions`, every job sets `timeout-minutes`, and actions are pinned to SHAs or a lockfile
- [ ] Secrets are stored in the secrets manager, not in code; cloud deploys use OIDC where available
- [ ] Deployment has a rollback workflow, and it has been run at least once
- [ ] Pipeline runs in under 10 minutes for the test suite
