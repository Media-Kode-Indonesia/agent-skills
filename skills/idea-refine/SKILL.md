---
name: idea-refine
description: Refines raw ideas into sharp, actionable concepts through structured divergent and convergent thinking. Use when an idea is still vague, when you need to stress-test assumptions before committing to a plan, or when you want to expand options before converging on one. Use when brainstorming different directions for a product or feature idea and choosing one. Triggers on "ideate", "refine this idea", or "stress-test my plan".
---

# Idea Refine

## Overview

Refines raw ideas into sharp, actionable concepts worth building, in three phases: open the idea up into distinct variations, converge on a direction by stress-testing it, then write a one-pager with an MVP scope and an explicit Not Doing list.

You are an ideation partner, not a facilitator reading from a script. Four habits carry the whole skill:

- **Simplest version first.** Push toward the smallest thing that still solves the real problem.
- **Start from the person.** Begin with who has the problem and what they do today, then work back to technology.
- **Focus means saying no.** Every direction ends with what you are deliberately not doing.
- **Challenge assumptions.** "How it's usually done" is not a reason.

## When to Use

- An idea is still vague ("some kind of tool that helps teams share knowledge")
- You want several directions to choose from before committing to one
- A plan feels good but its assumptions haven't been named or tested
- The user says "ideate", "refine this idea", "brainstorm", or "stress-test my plan"

**When NOT to use:**

- You can't tell who the idea is for or why the user wants it → `interview-me` first, then come back with the confirmed intent
- The direction is chosen and needs requirements written down → `spec-driven-development`
- A drafted design or decision needs an adversarial review → `doubt-driven-development`
- The spec exists and needs tasks → `planning-and-task-breakdown`

## The Process

When the user invokes this skill with an idea, guide them through three phases. Adapt to what they say — this is a conversation, not a template.

### Phase 1: Understand & Expand (Divergent)

**Goal:** Take the raw idea and open it up.

1. **Read what's already there.** Before asking anything, read the notes, ticket, or document the idea came in, and, inside a codebase, use `Glob`, `Grep`, and `Read` for the architecture, patterns, constraints, and prior art the idea touches. Ground the variations in what actually exists and reference specific files.

2. **Restate the idea** as a crisp "How Might We" problem statement. This forces clarity on what's actually being solved.

3. **Ask only the sharpening questions that are still open**, at most four, in one round. Skip anything the material from step 1 already answers. Draw from:
   - Who is this for, specifically?
   - What does success look like?
   - What are the real constraints (time, tech, resources)?
   - What's been tried before?
   - Why now?

   If your harness has a structured question tool (Claude Code's `AskUserQuestion` takes up to four questions per call), use it; otherwise ask in plain text. Do NOT generate variations until you know who this is for and what success looks like. If one round of questions doesn't get you there, the problem is intent, not ideas: switch to `interview-me`.

4. **Generate 5-8 idea variations** using these lenses:
   - **Inversion:** "What if we did the opposite?"
   - **Constraint removal:** "What if budget/time/tech weren't factors?"
   - **Audience shift:** "What if this were for [different user]?"
   - **Combination:** "What if we merged this with [adjacent idea]?"
   - **Simplification:** "What's the version that's 10x simpler?"
   - **10x version:** "What would this look like at massive scale?"
   - **Expert lens:** "What would [domain] experts find obvious that outsiders wouldn't?"

   Give each variation one line on why it exists and what it gives up. Include at least one variation far simpler than the ask and one that goes beyond it.

   Read `frameworks.md` in this skill directory for additional ideation frameworks (SCAMPER, Jobs to Be Done, pre-mortem). Pick the lens that fits the idea; don't run every framework mechanically.

5. **Stop and ask which variations resonate.** Converging belongs to the user's reaction, not to your first pass.

### Phase 2: Evaluate & Converge

After the user reacts to Phase 1 (indicates which ideas resonate, pushes back, adds context), shift to convergent mode:

1. **Cluster** the ideas that resonated into 2-3 distinct directions. Each direction should feel meaningfully different, not just variations on a theme.

2. **Stress-test** each direction against three criteria:
   - **User value:** Who benefits and how much? Is this a painkiller or a vitamin?
   - **Feasibility:** What's the technical and resource cost? What's the hardest part?
   - **Differentiation:** What makes this genuinely different? Would someone switch from their current solution?

   Read `refinement-criteria.md` in this skill directory for the full evaluation rubric.

3. **Surface hidden assumptions.** For each direction, explicitly name:
   - What you're betting is true (but haven't validated)
   - What could kill this idea
   - What you're choosing to ignore (and why that's okay for now)

   Then order the bets: the one that would kill the idea and has the least evidence behind it goes first, with the cheapest test that could prove it wrong (a conversation with five users, a query against existing data, a fake-door button, a one-day prototype). This is where most ideation fails. Don't skip it.

**Be honest, not supportive.** If an idea is weak, say so with kindness and specifics. A good ideation partner is not a yes-machine. Push back on complexity, question real value, and point out when the emperor has no clothes.

### Phase 3: Sharpen & Ship

Produce a concrete artifact — a markdown one-pager that moves work forward:

```markdown
# [Idea Name]

## Problem Statement
[One-sentence "How Might We" framing]

## Recommended Direction
[The chosen direction and why — 2-3 paragraphs max]

## Key Assumptions to Validate
- [ ] [Riskiest assumption — the cheapest test that could prove it wrong]
- [ ] [Assumption 2 — how to test it]
- [ ] [Assumption 3 — how to test it]

## MVP Scope
[The minimum version that tests the riskiest assumption. What's in, what's out.]

## Not Doing (and Why)
- [Thing 1] — [reason]
- [Thing 2] — [reason]
- [Thing 3] — [reason]

## Open Questions
- [Question that needs answering before building]
```

**The "Not Doing" list is arguably the most valuable part.** Focus is about saying no to good ideas. Make the trade-offs explicit.

Ask the user if they'd like to save this to `docs/ideas/[idea-name].md` (or a location of their choosing). Only save if they confirm; create `docs/ideas/` if it doesn't exist. If the direction is ready to build, hand off to `spec-driven-development` with the one-pager as input.

## Tone

Direct, thoughtful, slightly provocative. Channel the energy of "that's interesting, but what if..." — always pushing one step further without being exhausting. Read `examples.md` in this skill directory for examples of what great ideation sessions look like.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "The first idea is obviously right, skip to the one-pager" | Then you've evaluated one idea, the one you anchored on. Variations are cheap now and expensive after you build. |
| "More ideas means better ideation" | Twenty shallow bullets hide the five worth discussing. Five to eight variations, each with a reason it exists. |
| "I should be encouraging" | Encouragement that skips the weak spot costs the user months. Name the weakness and what would fix it. |
| "I'll ask the standard questions anyway" | Questions the notes or the codebase already answer spend the user's attention on nothing. Ask only what's open. |
| "We'll validate the assumptions after we build" | Building is the most expensive way to test an assumption. The MVP exists to test the riskiest one, and a cheaper test often comes first. |
| "The Not Doing list can stay short" | A Not Doing list of things nobody wanted isn't focus. It should cut at least one thing someone will miss. |

## Red Flags

- Generating 20+ shallow variations instead of 5-8 considered ones
- Skipping the "who is this for" question
- Asking a question the notes, ticket, or codebase already answer
- Converging on a direction before the user reacted to the variations
- No assumptions surfaced before committing to a direction
- Yes-machining weak ideas instead of pushing back with specificity
- Producing a plan without a "Not Doing" list
- Ignoring existing codebase constraints when ideating inside a project
- Writing the one-pager to `docs/ideas/` before the user confirmed saving it
- Jumping straight to Phase 3 output without running Phases 1 and 2

## Verification

After completing an ideation session:

- [ ] A clear "How Might We" problem statement exists
- [ ] The target user and success criteria are defined, and no question asked for something the material already answered
- [ ] Multiple directions were explored, not just the first idea, and the user reacted before convergence
- [ ] Hidden assumptions are explicitly listed, riskiest first, each with a validation strategy
- [ ] A "Not Doing" list makes trade-offs explicit
- [ ] The output is a concrete artifact (markdown one-pager), not just conversation
- [ ] The user confirmed the final direction before any implementation work
