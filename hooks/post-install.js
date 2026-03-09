#!/usr/bin/env node
/**
 * Post-install hook for zylos-notion.
 */

import fs from 'fs';
import path from 'path';
import { DEFAULT_CONFIG, DATA_DIR } from '../src/lib/config.js';

const HOME = process.env.HOME || '';
const ENV_FILE = path.join(HOME, 'zylos/.env');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

console.log('[post-install] Running notion setup...');

fs.mkdirSync(path.join(DATA_DIR, 'logs'), { recursive: true });

if (!fs.existsSync(CONFIG_PATH)) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2));
  console.log('[post-install] Created config.json');
} else {
  console.log('[post-install] Existing config.json detected, keep as-is');
}

let envContent = '';
try {
  envContent = fs.readFileSync(ENV_FILE, 'utf8');
} catch {
  // ignore
}

if (!envContent.includes('NOTION_API_KEY=')) {
  console.log('[post-install] NOTION_API_KEY not found in ~/zylos/.env');
  console.log('[post-install] Add NOTION_API_KEY and share the target pages/databases with your integration.');
}

console.log('[post-install] Complete.');
