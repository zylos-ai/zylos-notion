/**
 * Configuration loader for zylos-notion.
 *
 * Config file: ~/zylos/components/notion/config.json
 * Secrets: ~/zylos/.env (NOTION_API_KEY)
 */

import fs from 'fs';
import path from 'path';

const HOME = process.env.HOME || '';
export const DATA_DIR = path.join(HOME, 'zylos/components/notion');
export const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

export const DEFAULT_CONFIG = {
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

let config = null;
let configWatcher = null;
let configReloadTimer = null;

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

function normalizeConfig(raw) {
  const merged = mergeDeep(DEFAULT_CONFIG, raw);

  if (!Number.isFinite(merged.request.timeoutMs) || merged.request.timeoutMs <= 0) {
    merged.request.timeoutMs = DEFAULT_CONFIG.request.timeoutMs;
  }

  if (!Number.isInteger(merged.request.retries) || merged.request.retries < 0) {
    merged.request.retries = DEFAULT_CONFIG.request.retries;
  }

  if (!Number.isFinite(merged.output.truncateTextAt) || merged.output.truncateTextAt < 0) {
    merged.output.truncateTextAt = DEFAULT_CONFIG.output.truncateTextAt;
  }

  return merged;
}

export function ensureDataDir() {
  fs.mkdirSync(path.join(DATA_DIR, 'logs'), { recursive: true });
}

export function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const content = fs.readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(content);
      config = normalizeConfig(parsed);
    } else {
      console.warn(`[notion] Config file not found: ${CONFIG_PATH}`);
      config = normalizeConfig({});
    }
  } catch (err) {
    console.error(`[notion] Failed to load config: ${err.message}`);
    config = normalizeConfig({});
  }
  return config;
}

export function getConfig() {
  if (!config) {
    loadConfig();
  }
  return config;
}

export function saveConfig(newConfig) {
  ensureDataDir();
  const normalized = normalizeConfig(newConfig);
  const tmpPath = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(normalized, null, 2));
  fs.renameSync(tmpPath, CONFIG_PATH);
  config = normalized;
  return normalized;
}

export function watchConfig(onChange) {
  if (configWatcher) {
    configWatcher.close();
    configWatcher = null;
  }
  if (configReloadTimer) {
    clearTimeout(configReloadTimer);
    configReloadTimer = null;
  }

  const dir = path.dirname(CONFIG_PATH);
  const base = path.basename(CONFIG_PATH);

  if (!fs.existsSync(dir)) return;

  const scheduleReload = () => {
    if (configReloadTimer) clearTimeout(configReloadTimer);
    configReloadTimer = setTimeout(() => {
      configReloadTimer = null;
      if (!fs.existsSync(CONFIG_PATH)) return;
      console.log('[notion] Config file changed, reloading...');
      const next = loadConfig();
      if (onChange) onChange(next);
    }, 100);
  };

  configWatcher = fs.watch(dir, (_event, filename) => {
    if (filename && String(filename) === base) {
      scheduleReload();
    }
  });
}

export function stopWatching() {
  if (configReloadTimer) {
    clearTimeout(configReloadTimer);
    configReloadTimer = null;
  }
  if (configWatcher) {
    configWatcher.close();
    configWatcher = null;
  }
}

export function getCredentials() {
  return {
    apiKey: (process.env.NOTION_API_KEY || process.env.NOTION_TOKEN || '').trim(),
    apiBaseUrl: (process.env.NOTION_API_BASE_URL || '').trim(),
  };
}
