# @acme/timeparse

Parse and format human-readable durations such as `1h30m`, `90s` or `250ms`.

```js
const { parse, parseRange, formatDuration } = require('@acme/timeparse');

parse('1h30m');                 // 5400 (seconds)
parse('1h30m', { unit: 'ms' }); // 5400000
parseRange('5m-10m');           // { min: 300000, max: 600000 } (milliseconds)
formatDuration(5400000);        // '1h30m'
```

## CLI

```bash
npx timeparse 1h30m        # prints 5400000 (milliseconds)
npx timeparse --range 5m-10m
```

## API

- `parse(text, { unit = 's' })` returns the duration in `unit` and throws a `TypeError` for text that is not a duration.
- `parseDuration(text)` returns the duration in milliseconds, or `NaN` for text that is not a duration.
- `parseRange(text)` returns `{ min, max }` in milliseconds, or `null` when either side is not a duration.
- `formatDuration(ms)` formats milliseconds as `1h30m`.
