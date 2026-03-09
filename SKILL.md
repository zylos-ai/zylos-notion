---
name: notion
version: 0.1.0
description: >-
  Notion workspace integration capability for Zylos.
  Use when: (1) searching knowledge from Notion pages/databases,
  (2) reading page content for grounding,
  (3) creating notes/pages into a target page or database,
  (4) appending run logs or summaries back to Notion.
  Config at ~/zylos/components/notion/config.json.
type: capability

lifecycle:
  npm: true
  data_dir: ~/zylos/components/notion
  hooks:
    post-install: hooks/post-install.js
    pre-upgrade: hooks/pre-upgrade.js
    post-upgrade: hooks/post-upgrade.js
  preserve:
    - config.json
    - .env
    - data/

upgrade:
  repo: zylos-ai/zylos-notion
  branch: main

config:
  required:
    - name: NOTION_API_KEY
      description: "Notion integration token (Internal Integration Token)."
      sensitive: true

dependencies: []
---

# Notion

```bash
# Connectivity test
npm run cli -- test

# Search
npm run cli -- search "roadmap"

# Read page
npm run cli -- page <page_id>

# Query database
npm run cli -- db-query <database_id> --limit 20

# Create page under page
npm run cli -- page-create --parent-page <page_id> --title "Weekly Notes"

# Append text into page
npm run cli -- append --page <page_id> --text "Synced from Zylos"
```
