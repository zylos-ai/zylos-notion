#!/usr/bin/env node

/**
 * zylos-notion entrypoint.
 *
 * This component is capability-style (CLI-driven), not a long-running webhook server.
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.env.HOME || '', 'zylos/.env') });

import { ensureDataDir, getConfig, getCredentials, watchConfig, stopWatching, DATA_DIR } from './lib/config.js';
import { testConnection } from './lib/notion.js';
import { formatNotionError, resetClient } from './lib/client.js';

async function main() {
  ensureDataDir();
  const config = getConfig();

  console.log('[notion] Starting...');
  console.log(`[notion] Data directory: ${DATA_DIR}`);
  console.log(`[notion] Enabled: ${config.enabled}`);

  if (!config.enabled) {
    console.log('[notion] Component is disabled by config.');
    process.exit(0);
  }

  const creds = getCredentials();
  if (!creds.apiKey) {
    console.log('[notion] NOTION_API_KEY missing. Add it to ~/zylos/.env before using this component.');
    process.exit(0);
  }

  const verify = process.argv.includes('--verify');
  if (verify) {
    try {
      const connection = await testConnection();
      console.log('[notion] Connection OK:', connection.userName || connection.userId);
    } catch (err) {
      console.error('[notion] Connection check failed:', formatNotionError(err));
      process.exit(1);
    }
  }

  const watch = process.argv.includes('--watch');
  if (!watch) {
    console.log('[notion] Ready. Use: npm run cli -- --help');
    process.exit(0);
  }

  console.log('[notion] Watch mode enabled. Press Ctrl+C to exit.');
  watchConfig(() => {
    resetClient();
    console.log('[notion] Config reloaded. Notion client cache reset.');
  });
}

function shutdown() {
  stopWatching();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  console.error('[notion] Fatal error:', formatNotionError(err));
  process.exit(1);
});
