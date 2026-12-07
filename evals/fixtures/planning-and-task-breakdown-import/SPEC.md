# Spec: Contact import from CSV

## Objective
Account admins can import contacts from a CSV file exported from another CRM, instead of adding them one at a time.

## Non-Goals
Excel files, a column-mapping UI, updating existing contacts (merge), and imports through the public API.

## How it fits together
Upload (`POST /imports`) stores the file and enqueues an `import-contacts` job on the existing job runner (`src/jobs.js`). The worker parses the CSV, validates each row, inserts valid contacts with `src/contacts.js`, and writes an import report. The admin sees progress and the report at `GET /imports/:id`, and gets an email when the import finishes.

## Acceptance Criteria
- AC1: An admin uploads a CSV with the header `name,email,company` (columns in any order) and up to 10,000 rows. The response is 202 with an import ID within 2 seconds.
- AC2: `GET /imports/:id` shows the status (`queued`, `running`, `done`, `failed`) and, once done, the counts of imported, skipped and failed rows.
- AC3: A row with a missing or invalid email fails. The report lists its row number and the reason, and the other rows still import.
- AC4: A row whose email already exists in the account (case-insensitive), or appears earlier in the same file, is skipped and listed in the report as a duplicate.
- AC5: A file over 5 MB or over 10,000 rows is rejected at upload with 413 and a message that states the limit.
- AC6: The admin who started the import gets an email when it finishes, with the counts and a link to the report.
- AC7: Account members who are not admins get 403 from both endpoints.

## Verification
- Unit tests for the CSV parser, including quoted fields that contain commas and line breaks.
- An integration test for the worker against the in-memory contacts store.
- One end-to-end test: upload a small file, run the job runner, read the report.

## Existing code
- `src/jobs.js`: the job runner billing uses in production. A job that throws is retried, up to 3 attempts.
- `src/contacts.js`: the contacts store, with `insertContact` and `findByEmail`.
- `src/mailer.js`: `sendEmail(to, subject, body)`, used for invites today.
- `src/server.js`: the HTTP routes and the `requireRole` helper.
