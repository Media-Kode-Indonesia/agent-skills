# #214 Move consumers off parseDuration

`parse(text, { unit })` shipped in 2.3.0 and is what we want everyone on. `parseDuration(text)` should go away in 3.0.0. It has two problems:

- It returns milliseconds, while `parse` defaults to seconds, so people mix the two up.
- It returns `NaN` for bad input, and the `NaN` flows into timeouts and cron offsets. `parse` throws instead.

About 40 services import `@acme/timeparse`, and most of them still call `parseDuration` (checkout, scheduler, billing-worker and the ops scripts that use the `timeparse` CLI). Deprecate it in the next release, so teams get a nudge now and have until 3.0.0 to move.
