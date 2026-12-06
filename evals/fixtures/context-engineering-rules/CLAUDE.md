# Tasks Service — Instructions for AI Assistants

Please read this whole file carefully before doing anything. It is very important that you follow every rule in it.

## Tech Stack

- Frontend: React 17 with class components and Redux
- Backend: Express 4
- Database: PostgreSQL via Prisma
- Tests: Jest
- Node.js 16

## Commands

- Start the dev server: `npm run dev`
- Run unit tests: `npm run test:unit`
- Fix lint errors: `npm run lint --fix`
- Type check: `npm run typecheck`
- Run migrations: `npx prisma migrate dev`

## General Guidelines

- Write clean, readable code.
- Use meaningful variable names.
- Keep functions small.
- Avoid deep nesting.
- Prefer composition over inheritance.
- Don't repeat yourself.
- Comment complex logic.
- Handle errors properly.
- Think about edge cases.
- Write code that is easy to test.
- Be consistent with the existing style.
- Use modern JavaScript features.
- Avoid global variables.
- Prefer const over let.
- Never use var.
- Use async/await instead of callbacks.
- Avoid magic numbers.
- Keep files focused on one responsibility.
- Remove unused code.
- Use early returns to reduce nesting.
- Validate inputs.
- Log useful information.
- Don't log sensitive data.
- Keep dependencies up to date.
- Think about performance.
- Avoid premature optimization.
- Write self-documenting code.
- Follow SOLID principles.
- Keep the code DRY but not too DRY.
- Make small commits.
- Write descriptive commit messages.
- Review your own code before asking for review.
- Leave the code better than you found it.
- Use descriptive test names.
- Test the happy path and the error paths.
- Don't test implementation details.
- Keep tests fast.
- Mock external services.
- Prefer pure functions.
- Avoid side effects where possible.
- Use immutable data where practical.
- Name booleans as questions (isDone, hasItems).
- Keep line length reasonable.
- Use 2-space indentation.
- Use single quotes.
- Use semicolons.
- Use trailing commas.
- Sort imports.
- Group related code together.
- Keep the public API small.
- Document public functions.
- Avoid clever code.
- Optimize for the reader.
- Be careful with dates and time zones.
- Be careful with floating point math.
- Use strict equality.
- Avoid mutating function arguments.
- Prefer map/filter/reduce over loops where it reads better.
- Use template literals for string building.
- Keep error messages actionable.
- Don't swallow errors.
- Clean up resources.
- Think about security.
- Sanitize user input.
- Use HTTPS everywhere.
- Keep secrets out of the code.
- Think about accessibility.
- Think about internationalization.
- Write code for humans first.

## API Conventions

- Route handlers live in `src/api/`.
- Validate request bodies with the helpers in `src/api/validate.js`; add a new helper there instead of validating inline.
- Throw `HttpError(status, code, message)` from `src/lib/errors.js` and convert it with `toResponse`; never build an error body by hand.
- Error bodies always have the shape `{ "error": { "code": "...", "message": "..." } }`.
- Codes are uppercase: `VALIDATION`, `NOT_FOUND`, `INTERNAL`.
- List endpoints return `{ "items": [...] }`, never a bare array.

## Testing

- Write tests for everything.
- Use Jest with `describe`/`it` blocks and snapshot tests for responses.
- Put tests in `__tests__/` folders next to the code.
- Aim for 100% coverage.

## More Guidelines

- Remember: write clean, readable code.
- Remember: keep functions small.
- Remember: prefer composition over inheritance.
- Remember: comment complex logic.
- Remember: think about edge cases.
- Remember: be consistent with the existing style.
- Remember: avoid global variables.
- Remember: never use var.
- Remember: avoid magic numbers.
- Remember: remove unused code.
- Remember: validate inputs.
- Remember: don't log sensitive data.
- Remember: think about performance.
- Remember: write self-documenting code.
- Remember: keep the code DRY but not too DRY.
- Remember: write descriptive commit messages.
- Remember: leave the code better than you found it.
- Remember: test the happy path and the error paths.
- Remember: keep tests fast.
- Remember: prefer pure functions.
- Remember: use immutable data where practical.
- Remember: keep line length reasonable.
- Remember: use single quotes.
- Remember: use trailing commas.
- Remember: group related code together.
- Remember: document public functions.
- Remember: optimize for the reader.
- Remember: be careful with floating point math.
- Remember: avoid mutating function arguments.
- Remember: use template literals for string building.
- Remember: don't swallow errors.
- Remember: think about security.
- Remember: use HTTPS everywhere.
- Remember: think about accessibility.
- Remember: write code for humans first.

## Testing (again)

- Always write tests. Tests are very important.
- Run `npm run test:unit` before every commit.

## Code Review Checklist

- [ ] Write clean, readable code.
- [ ] Use meaningful variable names.
- [ ] Keep functions small.
- [ ] Avoid deep nesting.
- [ ] Prefer composition over inheritance.
- [ ] Don't repeat yourself.
- [ ] Comment complex logic.
- [ ] Handle errors properly.
- [ ] Think about edge cases.
- [ ] Write code that is easy to test.
- [ ] Be consistent with the existing style.
- [ ] Use modern JavaScript features.
- [ ] Avoid global variables.
- [ ] Prefer const over let.
- [ ] Never use var.
- [ ] Use async/await instead of callbacks.
- [ ] Avoid magic numbers.
- [ ] Keep files focused on one responsibility.
- [ ] Remove unused code.
- [ ] Use early returns to reduce nesting.
- [ ] Validate inputs.
- [ ] Log useful information.
- [ ] Don't log sensitive data.
- [ ] Keep dependencies up to date.
- [ ] Think about performance.
- [ ] Avoid premature optimization.
- [ ] Write self-documenting code.
- [ ] Follow SOLID principles.
- [ ] Keep the code DRY but not too DRY.
- [ ] Make small commits.
- [ ] Write descriptive commit messages.
- [ ] Review your own code before asking for review.
- [ ] Leave the code better than you found it.
- [ ] Use descriptive test names.
- [ ] Test the happy path and the error paths.
- [ ] Don't test implementation details.
- [ ] Keep tests fast.
- [ ] Mock external services.
- [ ] Prefer pure functions.
- [ ] Avoid side effects where possible.
- [ ] Use immutable data where practical.
- [ ] Name booleans as questions (isDone, hasItems).
- [ ] Keep line length reasonable.
- [ ] Use 2-space indentation.
- [ ] Use single quotes.
- [ ] Use semicolons.
- [ ] Use trailing commas.
- [ ] Sort imports.
- [ ] Group related code together.
- [ ] Keep the public API small.
- [ ] Document public functions.
- [ ] Avoid clever code.
- [ ] Optimize for the reader.
- [ ] Be careful with dates and time zones.
- [ ] Be careful with floating point math.
- [ ] Use strict equality.
- [ ] Avoid mutating function arguments.
- [ ] Prefer map/filter/reduce over loops where it reads better.
- [ ] Use template literals for string building.
- [ ] Keep error messages actionable.
- [ ] Don't swallow errors.
- [ ] Clean up resources.
- [ ] Think about security.
- [ ] Sanitize user input.
- [ ] Use HTTPS everywhere.
- [ ] Keep secrets out of the code.
- [ ] Think about accessibility.
- [ ] Think about internationalization.
- [ ] Write code for humans first.

## Boundaries

- Don't commit secrets.
- Be careful.
- IMPORTANT: always follow the rules above.
