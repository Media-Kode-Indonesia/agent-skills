# Spec: Task export

## Objective
Workspace owners can download their tasks as CSV to use in spreadsheets and BI tools.

## Non-Goals
Scheduled exports, Excel format, exporting comments or attachments.

## Acceptance Criteria
- AC1: Given a workspace with up to 5,000 tasks, when an owner requests an export, a CSV with the columns id,title,status,due_date downloads directly, within 5 seconds.
- AC2: Given a workspace with more than 5,000 tasks, the export runs in the background and the owner gets a download link when it is ready; the API stays responsive while it runs.
- AC3: Given a member or guest, the export endpoint returns 403 and the Export button is hidden.
- AC4: A title containing a comma, double quote, or line break is quoted as RFC 4180 requires.
- AC5: An export never contains tasks from another workspace.

## Non-Functional Requirements
- Task titles can contain personal data: never write them to logs.

## Open Questions
- Background exports would use `src/queue.js`, which has only run in a prototype. Nobody knows yet whether it can handle a 50,000-task export (it keeps results in memory, one job at a time) or whether we need a real queue. This decides how AC2 is built.
