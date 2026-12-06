# Contributing to Agent Skills

Thanks for your interest in contributing! This project is a collection of production-grade engineering skills for AI coding agents.

New here? [docs/developer-onboarding.md](docs/developer-onboarding.md) is a guided tour of how the repo fits together (the five layers, the verification loop, and the contribution paths) and tells you when to read this document, [skill-anatomy.md](docs/skill-anatomy.md), and [evals/README.md](evals/README.md). This file is the authoritative rulebook; the onboarding guide is the map.

## Adding a New Skill

### Before proposing a new skill

This pack already covers most of the development lifecycle, and many proposals overlap with an existing skill or another open PR. Before opening one, do these checks so reviewers aren't triaging duplicates:

1. **Search the catalog.** Browse [the skill list in the README](README.md) and skim `skills/` for an existing skill that covers your idea, whole or in part.
2. **Check open PRs.** Run `gh pr list --state open` (or browse the PRs tab) and look for proposals on the same topic. Clusters of near-duplicate skills already exist; don't add to them.
3. **Read the anatomy.** Confirm your idea fits the format in [docs/skill-anatomy.md](docs/skill-anatomy.md), an actionable workflow with verification, not vague advice.
4. **Justify the gap in your PR description.** State explicitly why this isn't covered by an existing skill or open PR. If it overlaps, propose extending the existing skill instead of adding a new one.

If your idea is a refinement of an existing skill, prefer a focused edit to that skill over a new directory.

### Creating the skill

1. Create a directory under `skills/` with a kebab-case name
2. Add a `SKILL.md` following the format in [docs/skill-anatomy.md](docs/skill-anatomy.md)
3. Include YAML frontmatter with `name` and `description` fields
4. Ensure the `description` starts with what the skill does (third person), then includes one or more `Use when` trigger conditions

### Skill Quality Bar

Skills should be:

- **Specific** — Actionable steps, not vague advice
- **Verifiable** — Clear exit criteria with evidence requirements
- **Battle-tested** — Based on real engineering workflows, not theoretical ideals
- **Minimal** — Only the content needed to guide the agent correctly

### Structure

Every new skill must have:

- `SKILL.md` in the skill directory
- YAML frontmatter with valid `name` and `description`
- An eval case file at `evals/cases/<skill-name>.json` — at least 3 positive triggers, 2 negative triggers (with `owner` where possible), and 1 behavioral eval. Execution evals must be backed by real files under `evals/fixtures/`; conversation-shaped skills may use a reviewer-gated `kind: "dialogue"` eval instead (see [evals/README.md](evals/README.md)). CI enforces these requirements.

New skills should generally follow the standard anatomy:

- **Overview** — What this skill does and why it matters
- **When to Use** — Triggering conditions
- **Process** — Step-by-step workflow
- **Common Rationalizations** — Excuses agents use to skip steps, with rebuttals
- **Red Flags** — Warning signs that the skill is being applied incorrectly
- **Verification** — How to confirm the skill was applied correctly

The frontmatter fields above are required. The section anatomy is a recommended pattern: equivalent headings such as `How It Works`, `Workflow`, or `Core Process` are fine when they preserve the same intent and keep the skill easy to follow.

### What Not to Do

- Don't duplicate content between skills — reference other skills instead
- Don't add skills that are vague advice instead of actionable processes
- Don't create supporting files unless content exceeds 100 lines
- Don't create an empty `scripts/` directory just to match another skill — add `scripts/` only when the skill includes runnable helpers
- Don't put reference material inside skill directories — use `references/` instead

## Modifying Existing Skills

- Keep changes focused and minimal
- Preserve the existing structure and tone
- Test that YAML frontmatter remains valid after edits

## Repo-scoped files

`AGENTS.md` and `CLAUDE.md` at the repo root configure agents working on the [`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills) repository itself. When writing setup guides or docs, do not instruct users to copy these files into their own projects or into a global agent configuration; the reusable assets are the skills in `skills/`.

## Translations

We don't accept translations of the documentation (README, `docs/`) or of skills and their content. Translated copies drift out of sync as skills and docs evolve, and we have no way to maintain them long-term without leaning on agent translations plus community corrections, which adds maintenance cost for limited value. Keep all skills, docs, and contributions in English.

## Testing Hooks

The session-start hook (`hooks/session-start.sh`) injects the `using-agent-skills` meta-skill into every new Claude Code session. Claude Code adds a SessionStart hook's plain-text stdout to the model's context, so the hook prints the meta-skill as plain text. Two limits from the [hooks reference](https://code.claude.com/docs/en/hooks) shape it:

- Stdout that is a single JSON object is read as structured hook output, and fields outside the hook schema never reach the model. Don't wrap the payload in JSON.
- Hook output is capped at 10,000 characters. Past that, the model gets a file path and a 2,000-character preview, so every line of the meta-skill counts against that cap.

A regression test at `hooks/session-start-test.sh` checks the payload: plain text, the complete meta-skill, within the cap, and a plain-text notice when the meta-skill is missing.

Run it before opening any PR that touches:

- `hooks/session-start.sh`
- `skills/using-agent-skills/SKILL.md` (the meta-skill content embedded by the hook)

```bash
bash hooks/session-start-test.sh
```

Expected output: `session-start payload OK`. The script exits non-zero on any assertion failure.

The simplify-ignore hook (`hooks/simplify-ignore.sh`, see [hooks/SIMPLIFY-IGNORE.md](hooks/SIMPLIFY-IGNORE.md)) hides blocks marked `simplify-ignore-start` / `simplify-ignore-end` from `/code-simplify`. A regression test at `hooks/simplify-ignore-test.sh` checks that the hook parses (`bash -n`), covers block filtering and the warning on malformed hook input, and runs the real hook through Read → Edit/Write → Stop round trips that must restore each file byte for byte. It needs `jq`, `perl`, and `shasum` or `sha1sum`. Run it from the repo root before opening any PR that touches `hooks/simplify-ignore.sh`:

```bash
bash hooks/simplify-ignore-test.sh
```

Expected last line: `Results: <n> passed, 0 failed`. The script exits non-zero on any failure.

`hooks/simplify-ignore-scan.py` finds files an older copy of the hook damaged (see [hooks/SIMPLIFY-IGNORE.md](hooks/SIMPLIFY-IGNORE.md#checking-for-damage-from-bash-52)). Its test, `bash hooks/simplify-ignore-scan-test.sh`, needs Python 3.7+ and git. Run it before opening any PR that touches the scanner.

CI runs these tests in the `validate-skills` job of `.github/workflows/test-plugin-install.yml` (steps "Test session-start hook payload", "Test simplify-ignore hook" and "Test simplify-ignore damage scanner"), so a PR that breaks a hook or the scanner fails the check.

## Reporting Issues

Open an issue if you find:

- A skill that gives incorrect or outdated guidance
- Missing coverage for a common engineering workflow
- Inconsistencies between skills

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
