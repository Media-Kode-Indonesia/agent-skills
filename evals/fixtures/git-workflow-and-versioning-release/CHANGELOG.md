# Changelog

All notable changes to this package are documented here.

## [Unreleased]

### Added
- `isOverdue(task, now)` helper

### Fixed
- `formatDueDate` returns ISO 8601 dates (`2025-01-31`) instead of `31/01/2025`, which sorted incorrectly

## [1.3.2] - 2025-05-02

### Fixed
- `formatDueDate` no longer throws on dates before 1970

## [1.3.1] - 2025-04-11

### Fixed
- `formatDueDate` uses UTC so due dates no longer shift by a day in negative time zones
