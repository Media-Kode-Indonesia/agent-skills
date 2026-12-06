# Agent instructions

## Commands
- Test: `npm test`
- Lint: `npm run lint -- --fix`
- Dev server: `npm run dev` (port 3000)

## Project structure
- `src/` application code; one module per resource (`tasks.js`, `workspaces.js`)
- `test/` tests mirror `src/`
- `docs/specs/` feature specs, one file per feature

## Code style
CommonJS, `'use strict'`, small pure functions, no default exports.

## Boundaries
- Always: run `npm test` before committing
- Ask first: new dependencies, schema changes
- Never: return another workspace's data; log task titles (they can contain personal data)
