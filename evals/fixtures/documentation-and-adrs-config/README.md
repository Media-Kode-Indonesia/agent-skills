# tasks-api

HTTP API for the task manager.

## Quick Start

1. Install dependencies: `npm install`
2. Copy the example config: `cp config.example.json config.json`, then set `databaseUrl`
3. Start the dev server: `npm run dev`
4. Open http://localhost:8080

## Configuration

All settings live in `config.json`:

| Key | Default | Description |
|---|---|---|
| `port` | `8080` | HTTP port |
| `databaseUrl` | (none) | Postgres connection string |

## Tests

`npm test`
