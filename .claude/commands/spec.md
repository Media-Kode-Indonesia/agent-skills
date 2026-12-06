---
description: Start spec-driven development — write a structured specification before writing code
---

Invoke the agent-skills:spec-driven-development skill.

Begin by understanding what the user wants to build. Ask clarifying questions about:
1. The objective and target users
2. Core features and acceptance criteria
3. Tech stack preferences and constraints
4. Known boundaries (what to always do, ask first about, and never do)

Then write the spec's feature layer: objective, scope and non-goals, acceptance criteria that a test could fail, edge cases, non-functional requirements, and open questions. For commands, project structure, code style, testing strategy, and boundaries, link the project's rules file (AGENTS.md or CLAUDE.md); write them out only for a new project or where the rules file lacks them.

Save the spec as SPEC.md in the project root (or at the location the project's rules file names for specs) and confirm with the user before proceeding.
