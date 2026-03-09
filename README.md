<p align="center">
  <img src="./assets/logo.png" alt="Zylos" height="120">
</p>

<h1 align="center">zylos-notion</h1>

<p align="center">
  Notion workspace integration capability for <a href="https://github.com/zylos-ai/zylos-core">Zylos</a>.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg" alt="Node.js"></a>
  <a href="https://discord.gg/GS2J39EGff"><img src="https://img.shields.io/badge/Discord-join-5865F2?logo=discord&logoColor=white" alt="Discord"></a>
</p>

---

- Search Notion pages and databases
- Read page metadata + block summaries
- Create pages under page or database
- Append execution notes back to Notion

## Install

```bash
zylos add notion
```

Or manual install:

```bash
cd ~/zylos/.claude/skills
git clone https://github.com/zylos-ai/zylos-notion.git notion
cd notion
npm install
```

## Configuration

1. Create a Notion internal integration in Notion developer settings.
2. Put token in `~/zylos/.env`:

```bash
NOTION_API_KEY=secret_xxx
```

3. Share target Notion pages/databases with your integration.
4. Optional defaults in `~/zylos/components/notion/config.json`:

```json
{
  "enabled": true,
  "defaults": {
    "parentPageId": "",
    "databaseId": ""
  }
}
```

## CLI Usage

```bash
npm run cli -- --help
```

Common commands:

```bash
npm run cli -- test
npm run cli -- search "incident report" --limit 5
npm run cli -- page <page_id>
npm run cli -- db-query <database_id> --limit 20
npm run cli -- page-create --parent-page <page_id> --title "Daily Summary"
npm run cli -- db-page-create --database <database_id> --title "Ops Log"
npm run cli -- append --page <page_id> --text "Run completed"
```

Config helper commands:

```bash
npm run cli -- config show
npm run cli -- config set-default-parent <page_id>
npm run cli -- config set-default-db <database_id>
```

## Testing

```bash
npm test
```

## Project Layout

```text
src/
  cli.js            # command entry
  index.js          # component entry
  lib/config.js     # config loader + watcher
  lib/client.js     # Notion SDK client + retry
  lib/notion.js     # Notion operations
hooks/
  post-install.js
  pre-upgrade.js
  post-upgrade.js
SKILL.md
```

## License

[MIT](./LICENSE)
