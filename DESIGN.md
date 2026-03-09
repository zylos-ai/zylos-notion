# zylos-notion Design Document

**Version**: v1.0.0
**Date**: 2026-03-09
**Author**: Zylos Team
**Repository**: https://github.com/zylos-ai/zylos-notion
**Status**: Implemented

---

## 1. Overview

`zylos-notion` is a capability component that lets Zylos read/write Notion workspace content through the official Notion API.

Primary goals:
- Query workspace knowledge from pages/databases.
- Create structured notes from agent outputs.
- Keep implementation simple and CLI-driven (no always-on service required).

## 2. Architecture

```text
zylos-notion/
  src/
    index.js        # capability entry (health/check/watch)
    cli.js          # user-facing command interface
    lib/config.js   # config and env handling
    lib/client.js   # Notion SDK client + retry
    lib/notion.js   # search/read/create/append operations
  hooks/
    post-install.js
    pre-upgrade.js
    post-upgrade.js
```

Data directory:

```text
~/zylos/components/notion/
  config.json
  logs/
```

## 3. Integration with Zylos

- Component type: `capability`.
- No PM2 long-running process required.
- Operations are invoked via `npm run cli -- ...`.
- Lifecycle hooks handle config bootstrap and migration safety.

## 4. Security & Permissions

- Credential source: `NOTION_API_KEY` in `~/zylos/.env`.
- Principle of least privilege is enforced by Notion share model:
  the integration can only access pages/databases explicitly shared to it.
- Sensitive secrets are never written into `config.json`.

## 5. Error Handling

- SDK-layer errors are normalized via `formatNotionError`.
- Retry strategy for transient errors:
  - `rate_limited`
  - `service_unavailable`
  - `gateway_timeout`
  - `internal_server_error`
  - `bad_gateway`
  - `conflict_error`

## 6. Future Extensions

- Rich block rendering to markdown/html.
- Property-level database writes (not only title/content).
- Optional MCP bridge mode for richer tool interoperability.
