#!/usr/bin/env node

/**
 * zylos-notion CLI
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.env.HOME || '', 'zylos/.env') });

import {
  appendParagraph,
  createPageInDatabase,
  createPageUnderPage,
  getPage,
  queryDatabase,
  searchWorkspace,
  testConnection,
} from './lib/notion.js';
import { formatNotionError } from './lib/client.js';
import { getConfig, saveConfig } from './lib/config.js';

const rawArgs = process.argv.slice(2);

function printUsage() {
  console.log(`
Notion CLI for Zylos

Usage:
  npm run cli -- <command> [options]

Commands:
  test
      Verify Notion auth and show current integration user.

  search <query> [--limit N] [--json]
      Search pages/databases in workspace.

  page <page_id> [--no-blocks] [--max-blocks N] [--json]
      Fetch one page and optional block summary.

  db-query <database_id> [--limit N] [--json]
      Query rows from a database.

  page-create --parent-page <page_id> --title <title> [--content <text>] [--json]
      Create a page under another page.

  db-page-create --database <database_id> --title <title> [--content <text>] [--json]
      Create a row(page) in a database.

  append --page <page_id> --text <text> [--json]
      Append one paragraph block to a page.

  config show
  config set-default-parent <page_id>
  config set-default-db <database_id>
      Manage defaults in ~/zylos/components/notion/config.json

Examples:
  npm run cli -- test
  npm run cli -- search "roadmap" --limit 5
  npm run cli -- page <page_id>
  npm run cli -- db-query <database_id> --limit 20
  npm run cli -- page-create --parent-page <page_id> --title "Weekly Notes"
  npm run cli -- append --page <page_id> --text "Synced from Zylos"
`);
}

function parseFlag(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1) return false;
  args.splice(idx, 1);
  return true;
}

function parseOption(args, name, fallback = null) {
  const idx = args.indexOf(name);
  if (idx === -1) return fallback;
  const value = args[idx + 1];
  if (value === undefined) return fallback;
  args.splice(idx, 2);
  return value;
}

function requireValue(value, message) {
  if (!value || String(value).trim().length === 0) {
    throw new Error(message);
  }
  return String(value).trim();
}

function printResult(result, json) {
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  // Human-readable output
  if (result.connection) {
    console.log(`Connected as: ${result.connection.userName || result.connection.userId} (${result.connection.userType})`);
    return;
  }

  if (result.results && Array.isArray(result.results)) {
    console.log(`Found ${result.total} result(s):`);
    for (const item of result.results) {
      console.log(`  [${item.object}] ${item.title || '(untitled)'}  ${item.url || item.id}`);
    }
    return;
  }

  if (result.pages && Array.isArray(result.pages)) {
    console.log(`${result.total} row(s):`);
    for (const page of result.pages) {
      console.log(`  ${page.title || '(untitled)'}  ${page.url || page.id}`);
    }
    return;
  }

  if (result.blocks && result.title) {
    console.log(`# ${result.title || '(untitled)'}\n`);
    for (const line of result.blocks.lines || []) {
      console.log(line);
    }
    if (result.blocks.hasMore) {
      console.log('\n... (more blocks available, use --max-blocks to increase)');
    }
    return;
  }

  if (result.url && result.title && result.id) {
    console.log(`Created: ${result.title || '(untitled)'}  ${result.url}`);
    return;
  }

  if (result.blockCount !== undefined) {
    console.log(`Appended ${result.blockCount} block(s).`);
    return;
  }

  console.log(JSON.stringify(result, null, 2));
}

async function handleConfig(args, jsonOutput) {
  const sub = args[0];
  const cfg = getConfig();

  if (sub === 'show') {
    printResult(cfg, jsonOutput);
    return;
  }

  if (sub === 'set-default-parent') {
    const pageId = requireValue(args[1], 'Missing page_id');
    const next = {
      ...cfg,
      defaults: {
        ...cfg.defaults,
        parentPageId: pageId,
      },
    };
    saveConfig(next);
    printResult({ ok: true, defaults: next.defaults }, jsonOutput);
    return;
  }

  if (sub === 'set-default-db') {
    const dbId = requireValue(args[1], 'Missing database_id');
    const next = {
      ...cfg,
      defaults: {
        ...cfg.defaults,
        databaseId: dbId,
      },
    };
    saveConfig(next);
    printResult({ ok: true, defaults: next.defaults }, jsonOutput);
    return;
  }

  throw new Error('Unknown config subcommand');
}

async function main() {
  const args = [...rawArgs];

  if (args.length === 0 || ['-h', '--help', 'help'].includes(args[0])) {
    printUsage();
    process.exit(0);
  }

  const jsonOutput = parseFlag(args, '--json');
  const command = args.shift();

  try {
    switch (command) {
      case 'test': {
        const data = await testConnection();
        printResult({ ok: true, connection: data }, jsonOutput);
        break;
      }

      case 'search': {
        const limit = Number(parseOption(args, '--limit', '10')) || 10;
        const query = args.join(' ').trim();
        const data = await searchWorkspace(query, limit);
        printResult(data, jsonOutput);
        break;
      }

      case 'page': {
        const pageId = requireValue(args.shift(), 'Missing page_id');
        const includeBlocks = !parseFlag(args, '--no-blocks');
        const maxBlocks = Number(parseOption(args, '--max-blocks', '100')) || 100;
        const data = await getPage(pageId, { includeBlocks, maxBlocks });
        printResult(data, jsonOutput);
        break;
      }

      case 'db-query': {
        const databaseId = requireValue(args.shift(), 'Missing database_id');
        const limit = Number(parseOption(args, '--limit', '10')) || 10;
        const data = await queryDatabase(databaseId, limit);
        printResult(data, jsonOutput);
        break;
      }

      case 'page-create': {
        const cfg = getConfig();
        const parentPageId = parseOption(args, '--parent-page', cfg.defaults.parentPageId);
        const title = parseOption(args, '--title');
        const content = parseOption(args, '--content', '');

        const data = await createPageUnderPage(
          requireValue(parentPageId, 'Missing --parent-page and no default parent page configured'),
          requireValue(title, 'Missing --title'),
          content
        );
        printResult(data, jsonOutput);
        break;
      }

      case 'db-page-create': {
        const cfg = getConfig();
        const databaseId = parseOption(args, '--database', cfg.defaults.databaseId);
        const title = parseOption(args, '--title');
        const content = parseOption(args, '--content', '');

        const data = await createPageInDatabase(
          requireValue(databaseId, 'Missing --database and no default database configured'),
          requireValue(title, 'Missing --title'),
          content
        );
        printResult(data, jsonOutput);
        break;
      }

      case 'append': {
        const pageId = parseOption(args, '--page');
        const text = parseOption(args, '--text');
        const data = await appendParagraph(
          requireValue(pageId, 'Missing --page'),
          requireValue(text, 'Missing --text')
        );
        printResult(data, jsonOutput);
        break;
      }

      case 'config': {
        await handleConfig(args, jsonOutput);
        break;
      }

      default:
        throw new Error(`Unknown command: ${command}`);
    }
  } catch (err) {
    console.error(`Error: ${formatNotionError(err)}`);
    process.exit(1);
  }
}

main();
