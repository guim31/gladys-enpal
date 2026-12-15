// -----------------------------------------------------------------------------
// A test world: the SDK's fake Gladys, the integration wired on it, and a fake
// Enpal Box answering with the real InfluxDB answers of test/fixtures/real.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { MemoryStore } from '../../src/store.js';

/** A real answer captured from an InfluxDB 2 container: { status, body }. */
export function realAnswer(name) {
  return JSON.parse(
    readFileSync(new URL(`../fixtures/real/${name}.json`, import.meta.url), 'utf8'),
  );
}

/** The real CSV of an Enpal Box (Home Assistant integration fixture). */
export function enpalBoxCsv() {
  return readFileSync(
    new URL('../fixtures/real/enpal-box-last-values.csv', import.meta.url),
    'utf8',
  );
}

export const CONFIG = { host: '192.0.2.10', token: 'test-token', org: 'enpal', bucket: 'solar' };

/**
 * A fake box. `box.query` is what the next queries answer: a { status, body },
 * an Error to throw (network failure), or a function of the request.
 */
export function createBox({
  query = realAnswer('query-enpal'),
  health = realAnswer('health'),
} = {}) {
  const box = {
    query,
    health,
    requests: [],
    async fetch(url, init = {}) {
      box.requests.push({ url: String(url), init });
      const answer = String(url).includes('/health') ? box.health : box.query;
      const resolved = typeof answer === 'function' ? answer(String(url), init) : answer;
      if (resolved instanceof Error) {
        throw resolved;
      }
      return new Response(resolved.body, { status: resolved.status });
    },
  };
  return box;
}

/** A network failure as Node's fetch throws it. */
export function refused() {
  return Object.assign(new TypeError('fetch failed'), {
    cause: Object.assign(new Error('connect ECONNREFUSED 192.0.2.10:8086'), {
      code: 'ECONNREFUSED',
    }),
  });
}

/**
 * @param {object} [options]
 * @param {object} [options.config] configuration (CONFIG by default)
 * @param {object} [options.box] createBox() result
 * @param {object[]} [options.devices] devices already created in Gladys
 * @param {object} [options.store]
 */
export async function createWorld({
  config = CONFIG,
  box = createBox(),
  devices = [],
  store = new MemoryStore(),
  timers = false,
  // The fixtures were captured on 2026-12-15 around 09:07 UTC: a clock a few
  // minutes later keeps them fresh whatever the date of the test.
  clock = () => Date.parse('2026-12-15T09:12:00Z'),
} = {}) {
  const gladys = createFakeGladys({ config, devices });
  const app = registerHandlers(gladys, {
    store,
    fetch: box.fetch,
    timers,
    clock,
    timeoutMs: 1000,
  });
  await gladys.connect();
  await app.ready;
  return {
    gladys,
    fake: gladys.fake,
    app,
    hub: app.hub,
    box,
    store,
    /** Add every discovered device to Gladys, as the user would. */
    async addAll() {
      for (const device of gladys.fake.discoveredDevices) {
        await gladys.fake.deviceCreated(device);
      }
    },
    async stop() {
      await app.stop();
    },
  };
}
