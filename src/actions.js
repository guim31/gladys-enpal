// -----------------------------------------------------------------------------
// The "Test the connection" button of the Configuration screen, and the scene
// action "Read the Enpal Box now".
//
// Gladys shows what a handler returns in green and what it throws in red:
// every failure throws an ActionFailure carrying the four-language message.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ActionFailure, formatNumber, joinLines, localize } from './i18n.js';
import { configErrorText } from './hub.js';
import { InfluxClient } from './influx.js';
import { ACTION_TEXT, SCENE_TEXT, STATUS, readErrorText } from './texts.js';

const logger = createLogger({ name: 'enpal-actions' });

export const ACTION_KEYS = { TEST_CONNECTION: 'test_connection' };
export const SCENE_ACTION_KEYS = { READ_NOW: 'read_now' };

/** A per-language text from a template whose arguments are four-language texts. */
const withError = (table, error) =>
  localize({
    en: () => table.en(error.en),
    fr: () => table.fr(error.fr),
    de: () => table.de(error.de),
    es: () => table.es(error.es),
  });

/**
 * Test the connection with the configuration as saved.
 * @param {import('./hub.js').EnpalHub} hub
 * @param {{ fetch?: typeof fetch }} [options]
 */
export async function testConnection(hub, { fetch } = {}) {
  logger.info('Connection test requested');
  if (!hub.target) {
    throw new ActionFailure(
      hub.configError && hub.configError.code !== 'noHost'
        ? configErrorText(hub.configError)
        : localize(STATUS.notConfigured),
    );
  }
  const client = new InfluxClient({
    url: hub.target.url,
    token: hub.target.token,
    org: hub.target.org,
    ...(fetch ? { fetch } : {}),
    ...(hub.timeoutMs ? { timeoutMs: hub.timeoutMs } : {}),
  });
  let version;
  let values;
  try {
    ({ version } = await client.health());
    ({ values } = await hub.read());
  } catch (err) {
    throw new ActionFailure(withError(ACTION_TEXT.failed, readErrorText(err)));
  }
  const lines = [localize(ACTION_TEXT.connected, version, Object.keys(values).length)];
  const watts = (lang, value) =>
    value === undefined ? '?' : `${formatNumber(value / 1000, lang, 2)} kW`;
  lines.push(
    Object.fromEntries(
      ['en', 'fr', 'de', 'es'].map((lang) => [
        lang,
        ACTION_TEXT.power[lang](
          watts(lang, values.pvPower),
          watts(lang, values.housePower),
          watts(lang, values.gridExport === undefined ? undefined : -values.gridExport),
        ),
      ]),
    ),
  );
  if (values.batteryLevel !== undefined) {
    lines.push(localize(ACTION_TEXT.battery, `${values.batteryLevel} %`));
  }
  if (values.wallboxPower !== undefined || values.wallboxTotal !== undefined) {
    lines.push(ACTION_TEXT.wallbox);
  }
  return joinLines(lines);
}

/**
 * Scene action: read the box now, and give the main values to the next
 * actions of the scene.
 * @param {import('./hub.js').EnpalHub} hub
 * @param {{ cycle: Function }} poller
 */
export async function readNow(hub, poller) {
  if (!hub.target) {
    throw new ActionFailure(withError(SCENE_TEXT.failed, localize(STATUS.notConfigured)));
  }
  await poller.cycle({ force: true });
  if (hub.status.error) {
    throw new ActionFailure(withError(SCENE_TEXT.failed, readErrorText(hub.status.error)));
  }
  const v = hub.values;
  const outputs = {
    pv_power: v.pvPower,
    house_power: v.housePower,
    grid_power: v.gridExport === undefined ? undefined : v.gridExport === 0 ? 0 : -v.gridExport,
    battery_level: v.batteryLevel,
  };
  return Object.fromEntries(Object.entries(outputs).filter(([, value]) => value !== undefined));
}
