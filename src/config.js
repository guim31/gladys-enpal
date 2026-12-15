// -----------------------------------------------------------------------------
// Integration configuration. DEFAULT_CONFIG mirrors the `default` values of
// the manifest (test/manifest.test.js checks both sides).
//
// One Enpal Box per integration: the address of the box, the port of its
// InfluxDB 2 (8086), the read token and the organisation Enpal gives on
// request, the bucket ("solar" on every box seen so far) and the pace of the
// reads.
// -----------------------------------------------------------------------------

import { DEFAULT_LANGUAGE, LANGUAGES } from './i18n.js';

/** Seconds between two reads (the box writes its values every few seconds). */
export const POLL_INTERVALS = ['15', '30', '60', '120', '300'];

export const DEFAULT_CONFIG = {
  language: DEFAULT_LANGUAGE,
  host: '',
  port: 8086,
  token: '',
  org: 'enpal',
  bucket: 'solar',
  poll_interval: '60',
};

// What InfluxDB accepts as organisation and bucket names, minus the quotes
// and backslashes that would need escaping in a Flux string.
const NAME = /^[^"\\\n\r]{1,64}$/;
const HOST = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$|^\[[0-9A-Fa-f:.]+\]$/;

/**
 * Merge the user config with the defaults, with the right types.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG };
  for (const [key, value] of Object.entries(raw ?? {})) {
    // An emptied field arrives as null or "": keep the default.
    if (key in DEFAULT_CONFIG && value !== null && value !== undefined && value !== '') {
      config[key] = value;
    }
  }
  if (!LANGUAGES.includes(config.language)) {
    config.language = DEFAULT_LANGUAGE;
  }
  config.poll_interval = String(config.poll_interval);
  if (!POLL_INTERVALS.includes(config.poll_interval)) {
    config.poll_interval = DEFAULT_CONFIG.poll_interval;
  }
  for (const key of ['host', 'token', 'org', 'bucket']) {
    config[key] = String(config[key]).trim();
  }
  return config;
}

/** Milliseconds between two reads. */
export function pollIntervalMs(config) {
  return Number(config.poll_interval) * 1000;
}

/**
 * The InfluxDB to read, or the first mistake of the configuration.
 * The address may be typed as a host ("192.168.1.50") or as a URL
 * ("http://192.168.1.50:8086"): the scheme and the port of a URL win.
 * @param {object} config normalized
 * @returns {{ target: { url, host, token, org, bucket } | null, error: { code, params } | null }}
 */
export function readTarget(config) {
  const fail = (code, params = {}) => ({ target: null, error: { code, params } });
  let host = config.host;
  if (host === '') {
    return fail('noHost');
  }
  let scheme = 'http';
  let port = config.port;
  if (host.includes('://')) {
    let url;
    try {
      url = new URL(host);
    } catch {
      return fail('badHost', { host: safeHost(host) });
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      return fail('badHost', { host: safeHost(host) });
    }
    scheme = url.protocol.slice(0, -1);
    host = url.hostname;
    if (url.port) {
      port = url.port;
    }
  }
  if (!HOST.test(host)) {
    return fail('badHost', { host: safeHost(host) });
  }
  port = Number(port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return fail('badPort', { port: String(config.port).slice(0, 16) });
  }
  if (config.token === '') {
    return fail('noToken');
  }
  if (!NAME.test(config.org)) {
    return fail('badOrg');
  }
  if (!NAME.test(config.bucket)) {
    return fail('badBucket');
  }
  return {
    target: {
      url: `${scheme}://${host}:${port}`,
      host,
      token: config.token,
      org: config.org,
      bucket: config.bucket,
    },
    error: null,
  };
}

/** A typed address, without the credentials a user may have pasted in it. */
function safeHost(text) {
  return text.replace(/^([a-z]+:\/\/)?[^@/]*@/i, '$1…@').slice(0, 64);
}
