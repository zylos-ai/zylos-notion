/**
 * Notion SDK client helper.
 */

import { Client, isNotionClientError } from '@notionhq/client';
import { getConfig, getCredentials } from './config.js';

let clientInstance = null;
let clientFingerprint = '';

function canRetry(err) {
  if (!isNotionClientError(err)) return false;
  return [
    'rate_limited',
    'service_unavailable',
    'gateway_timeout',
    'internal_server_error',
    'bad_gateway',
    'conflict_error',
  ].includes(err.code);
}

export function getClient() {
  const cfg = getConfig();
  const creds = getCredentials();

  if (!creds.apiKey) {
    throw new Error('NOTION_API_KEY is required in ~/zylos/.env');
  }

  const fingerprint = [creds.apiKey, cfg.notionVersion, cfg.request.timeoutMs, creds.apiBaseUrl].join(':');
  if (clientInstance && fingerprint === clientFingerprint) {
    return clientInstance;
  }

  clientInstance = new Client({
    auth: creds.apiKey,
    notionVersion: cfg.notionVersion,
    timeoutMs: cfg.request.timeoutMs,
    ...(creds.apiBaseUrl ? { baseUrl: creds.apiBaseUrl } : {}),
  });
  clientFingerprint = fingerprint;
  return clientInstance;
}

export function resetClient() {
  clientInstance = null;
  clientFingerprint = '';
}

export function formatNotionError(err) {
  if (isNotionClientError(err)) {
    return `[${err.code}] ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

export async function withRetry(fn) {
  const retries = getConfig().request.retries;
  let lastErr = null;

  for (let i = 0; i <= retries; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i === retries || !canRetry(err)) {
        throw err;
      }
      const retryAfterSec = isNotionClientError(err) && err.headers
        ? Number(err.headers.get?.('retry-after') || err.headers['retry-after'] || 0)
        : 0;
      const backoffMs = retryAfterSec > 0
        ? retryAfterSec * 1000
        : Math.min(250 * Math.pow(2, i), 10000);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw lastErr || new Error('Unknown request error');
}
