# task-dates

Date helpers shared by the task apps. Published to the internal npm registry.

## Consumers

| Consumer | How it uses this package |
|---|---|
| Billing export job | Splits the output of `formatDueDate` on `/` to build invoice due dates |
| Mobile app 4.x | Shows `formatDueDate` output directly to users |
| Web dashboard | Uses `isOverdue` only (not released yet) |

## Releasing

Releases are tagged `v<version>`. The release commit updates `package.json`, `package-lock.json`, and `CHANGELOG.md` together. Do not push or publish without approval from the package owner.
