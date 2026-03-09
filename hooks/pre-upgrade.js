#!/usr/bin/env node
/**
 * Pre-upgrade hook for zylos-notion.
 */

import fs from 'fs';
import path from 'path';

const HOME = process.env.HOME || '';
const CONFIG_PATH = path.join(HOME, 'zylos/components/notion/config.json');

console.log('[pre-upgrade] Running notion pre-upgrade checks...');

if (fs.existsSync(CONFIG_PATH)) {
  const backupPath = CONFIG_PATH + '.backup';
  fs.copyFileSync(CONFIG_PATH, backupPath);
  console.log(`[pre-upgrade] Config backed up to ${backupPath}`);
}

console.log('[pre-upgrade] Complete.');
