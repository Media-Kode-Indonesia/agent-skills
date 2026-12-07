# Changelog

All notable changes to this project are documented here. The format is based on Keep a Changelog, and the project follows Semantic Versioning.

## [Unreleased]

## [2.3.1] - 2026-11-02

### Fixed

- `parse('1h30m')` now returns 5400 seconds instead of 5400.0000001.

## [2.3.0] - 2026-10-14

### Added

- `parse(text, { unit })` parses a duration and returns it in seconds, or in the unit you pass: `'ms'`, `'s'`, `'min'` or `'h'`. It throws a `TypeError` that quotes the input when the text is not a duration.

## [2.2.0] - 2026-07-21

### Added

- `parseRange(text)` parses ranges such as `5m-10m`.
