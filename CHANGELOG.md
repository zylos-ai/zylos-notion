# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Improved
- CLI human-readable output in non-JSON mode (search results, page content, connection info).
- Default retries increased from 1 to 3 for better rate-limit handling.
- Retry logic now reads `Retry-After` header; uses exponential backoff as fallback.
- Block fetching (`getPage`) follows pagination cursors automatically.
- Long text auto-chunked at `truncateTextAt` limit for `createPageUnderPage`, `createPageInDatabase`, and `appendParagraph`.

### Added
- CLAUDE.md with project conventions and architecture guide.
- Unit tests (10 tests covering core operations).
- `.env` added to SKILL.md `preserve` list.

## [0.1.0] - 2026-03-09

### Added
- Initial `zylos-notion` component scaffold.
- Notion SDK integration (`@notionhq/client`).
- CLI commands:
  - `test`
  - `search`
  - `page`
  - `db-query`
  - `page-create`
  - `db-page-create`
  - `append`
  - `config show/set-default-*`
- Lifecycle hooks for post-install, pre-upgrade backup, post-upgrade config migration.
- Capability-oriented SKILL metadata and usage documentation.
