#!/usr/bin/env node
/**
 * Post-upgrade hook for zylos-notion.
 */

import fs from 'fs';
import path from 'path';

const HOME = process.env.HOME || '';
const CONFIG_PATH = path.join(HOME, 'zylos/components/notion/config.json');

const DEFAULTS = {
  enabled: true,
  notionVersion: '2022-06-28',
  request: {
    timeoutMs: 15000,
    retries: 3,
  },
  defaults: {
    parentPageId: '',
    databaseId: '',
  },
  output: {
    truncateTextAt: 2000,
  },
};

function mergeDeep(base, input) {
  if (!input || typeof input !== 'object') return { ...base };
  const out = { ...base };
  for (const [key, value] of Object.entries(input)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      base[key] &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      out[key] = mergeDeep(base[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

console.log('[post-upgrade] Running notion migrations...');

if (!fs.existsSync(CONFIG_PATH)) {
  console.log('[post-upgrade] No config file found, skip.');
  process.exit(0);
}

try {
  const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const merged = mergeDeep(DEFAULTS, raw);

  let changed = false;
  if (JSON.stringify(raw) !== JSON.stringify(merged)) {
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2));
    console.log('[post-upgrade] Config migration applied.');
  } else {
    console.log('[post-upgrade] No migration needed.');
  }
} catch (err) {
  console.error('[post-upgrade] Migration failed:', err.message);
  process.exit(1);
}

console.log('[post-upgrade] Complete.');
