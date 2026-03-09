# AI Development Guide

## Project Conventions

- **ESM only** — `import`/`export`, never `require()`. `"type": "module"` in package.json
- **Node.js 20+** — Minimum runtime version
- **Conventional commits** — `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`
- **No `files` in package.json** — Rely on `.gitignore` to exclude
- **Secrets in `.env` only** — Never commit secrets. `~/zylos/.env` for credentials, `config.json` for non-sensitive runtime config
- **English for code** — Comments, commit messages, PR descriptions, documentation

## Architecture

This is a **capability** component (CLI-driven, no long-running service).

```
Code:    ~/zylos/.claude/skills/notion/    # Overwritten on upgrade
Data:    ~/zylos/components/notion/         # Preserved across upgrades
Secrets: ~/zylos/.env                       # NOTION_API_KEY
```

## Directory Layout

```
src/
  index.js          # Component entry (startup checks, optional watch mode)
  cli.js            # CLI command interface
  lib/
    config.js       # Config loader, validator, watcher
    client.js       # Notion SDK client singleton + retry with backoff
    notion.js       # Business operations (search, read, create, append)
    notion.test.js  # Unit tests (node --test --experimental-test-module-mocks)
hooks/
  post-install.js   # Create data dirs, default config
  pre-upgrade.js    # Backup config before upgrade
  post-upgrade.js   # Migrate config schema after upgrade
```

## Testing

```bash
npm test
```

Uses Node.js built-in test runner with module mocking. Tests mock `@notionhq/client` to avoid real API calls.

## Config Management

| Location | What goes here |
|----------|---------------|
| `~/zylos/.env` | `NOTION_API_KEY`, `NOTION_API_BASE_URL` (optional) |
| `~/zylos/components/notion/config.json` | Runtime config (enabled, retries, defaults) |

## Error Handling

- API errors normalized via `formatNotionError()`
- Transient errors retried with exponential backoff (respects `Retry-After` header)
- Retryable codes: `rate_limited`, `service_unavailable`, `gateway_timeout`, `internal_server_error`, `bad_gateway`, `conflict_error`
