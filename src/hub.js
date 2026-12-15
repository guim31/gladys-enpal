// -----------------------------------------------------------------------------
// The hub: the configured Enpal Box, its InfluxDB client, what the box has
// shown (a battery, a wallbox) and what the last read gave. Everything the SDK
// handlers do goes through it.
//
// - The installation is published as soon as the configuration is complete;
//   the battery and the wallbox once a read has seen them (kept in /data, so
//   a restart while the box does not answer publishes the same devices).
// - A read cycle asks the box for the last value of every series it uses,
//   publishes the values that changed for the devices the user added (plus a
//   heartbeat every 6 hours) and follows the reachability of the box: one log
//   line and one scene event when it stops answering, one when it is back.
// - A cumulative index is never published lower than before: a value that
//   transiently reads 0 would otherwise make Gladys count the whole index as
//   consumed (or produced) in 30 minutes.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { readTarget } from './config.js';
import { buildQuery, equipmentOf, readingsOf } from './enpal.js';
import { joinLines, localize, pick } from './i18n.js';
import { InfluxClient, InfluxError } from './influx.js';
import { createIssueLog } from './issues.js';
import { DEVICE_TYPES, FEATURES, PLATFORM_ID, buildDevice } from './model.js';
import { CONFIG_ERRORS, DEVICE_NAMES, NAMES, STATUS, readErrorText } from './texts.js';

const logger = createLogger({ name: 'enpal' });

export const HEARTBEAT_MS = 6 * 60 * 60 * 1000;
/** Failed reads in a row before a box that answered is declared lost. */
export const UNREACHABLE_AFTER = 2;
export const TRIGGERS = {
  UNREACHABLE: 'box_unreachable',
  REACHABLE: 'box_reachable',
};

export class EnpalHub {
  /**
   * @param {object} options
   * @param {object} options.gladys GladysIntegration (or the SDK's fake Gladys)
   * @param {object} options.store src/store.js
   * @param {typeof fetch} [options.fetch] test seam for the HTTP client
   * @param {number} [options.timeoutMs] per request
   * @param {() => void} [options.onChange] what the widget shows changed
   */
  constructor({ gladys, store, fetch, timeoutMs, onChange }) {
    this.gladys = gladys;
    this.store = store;
    this.fetch = fetch;
    this.timeoutMs = timeoutMs;
    this.onChange = onChange ?? (() => {});
    this.config = null;
    this.target = null;
    this.configError = null;
    this.client = null;
    this.equipment = { battery: false, wallbox: false };
    this.values = {};
    this.fields = 0;
    this.status = { reachable: undefined, failures: 0, error: null };
    this.indexFloor = new Map();
    this.lastStatus = null;
    this.lastSummary = null;
    this.issues = createIssueLog(logger);
  }

  get lang() {
    return this.config?.language ?? 'fr';
  }

  // --- Configuration -------------------------------------------------------------

  /** Apply a configuration: publish the devices, report the status. */
  async configure(config) {
    const previous = this.target;
    this.config = config;
    const { target, error } = readTarget(config);
    this.target = target;
    this.configError = error;
    // Same data (box and bucket): the index floors stay. Same access too
    // (token, organisation): the reachability stays, otherwise a new token
    // is judged on its own first read.
    const sameData =
      target && previous && target.url === previous.url && target.bucket === previous.bucket;
    const sameAccess = sameData && target.token === previous.token && target.org === previous.org;
    if (!sameData) {
      this.values = {};
      this.fields = 0;
      this.indexFloor.clear();
    }
    if (!sameAccess) {
      this.status = { reachable: undefined, failures: 0, error: null };
    }
    this.client = target
      ? new InfluxClient({
          url: target.url,
          token: target.token,
          org: target.org,
          ...(this.fetch ? { fetch: this.fetch } : {}),
          ...(this.timeoutMs ? { timeoutMs: this.timeoutMs } : {}),
        })
      : null;
    const saved = await this.store.get('equipment');
    this.equipment = {
      battery: saved?.battery === true,
      wallbox: saved?.wallbox === true,
    };
    if (error && error.code !== 'noHost') {
      logger.warn(`Configuration mistake: ${pick(configErrorText(error), 'en')}`);
    }
    logger.info(
      target
        ? `Configuration: Enpal Box at ${target.host}, every ${config.poll_interval} s`
        : 'Configuration: no Enpal Box to read yet',
    );
    await this.publishDevices();
    await this.reportStatus({ force: true });
  }

  // --- Devices -------------------------------------------------------------------

  /** The device types to publish. */
  deviceTypes() {
    if (!this.target) {
      return [];
    }
    return DEVICE_TYPES.filter((type) => type === 'installation' || this.equipment[type]);
  }

  buildDevices() {
    const names = NAMES[this.lang] ?? NAMES.en;
    return this.deviceTypes().map((type) =>
      buildDevice(this.gladys, type, { deviceName: pick(DEVICE_NAMES[type], this.lang), names }),
    );
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(this.buildDevices());
  }

  /** The device type of one of our external ids, or null. */
  typeOf(externalId) {
    return (
      DEVICE_TYPES.find(
        (type) => this.gladys.externalIds(type, PLATFORM_ID).device === externalId,
      ) ?? null
    );
  }

  /** The device of a type as created in Gladys (its name there), or null. */
  createdDevice(type) {
    const id = buildDevice(this.gladys, type, { deviceName: '', names: {} }).external_id;
    return (this.gladys.devices ?? []).find((device) => device.external_id === id) ?? null;
  }

  // --- Reading -------------------------------------------------------------------

  /**
   * Read the box once.
   * @returns {Promise<{ values: Record<string, number>, fields: number }>}
   */
  async read() {
    if (!this.client) {
      throw new InfluxError('notConfigured');
    }
    const rows = await this.client.query(buildQuery(this.target.bucket));
    const { values, fields } = readingsOf(rows);
    if (Object.keys(values).length === 0) {
      throw new InfluxError('noData');
    }
    return { values, fields };
  }

  /** One read cycle: read, publish, follow the reachability. */
  async poll() {
    if (!this.target) {
      return;
    }
    let readings;
    try {
      readings = await this.read();
    } catch (err) {
      await this.onFailure(err);
      return;
    }
    await this.onSuccess(readings);
  }

  async onSuccess({ values, fields }) {
    const wasLost = this.status.reachable === false;
    this.status = { reachable: true, failures: 0, error: null };
    this.values = values;
    this.fields = Object.keys(values).length;
    this.issues.ok('read', 'Enpal Box answers again');
    if (wasLost) {
      await this.fireTrigger(TRIGGERS.REACHABLE, {});
    }
    const seen = equipmentOf(values);
    if ((seen.battery && !this.equipment.battery) || (seen.wallbox && !this.equipment.wallbox)) {
      this.equipment = {
        battery: this.equipment.battery || seen.battery,
        wallbox: this.equipment.wallbox || seen.wallbox,
      };
      logger.info(
        `Equipment seen: battery ${this.equipment.battery ? 'yes' : 'no'}, ` +
          `wallbox ${this.equipment.wallbox ? 'yes' : 'no'}`,
      );
      await this.store.set('equipment', this.equipment);
      await this.publishDevices();
    }
    logger.debug(`Read ${this.fields} values (${fields} series)`);
    await this.publishStates();
    await this.reportStatus();
    this.notifyIfChanged();
  }

  async onFailure(err) {
    const failures = this.status.failures + 1;
    this.status = { ...this.status, failures, error: err };
    this.issues.fail('read', `Enpal Box not read: ${err.message}`);
    if (failures >= UNREACHABLE_AFTER && this.status.reachable !== false) {
      const wasReachable = this.status.reachable === true;
      this.status.reachable = false;
      if (wasReachable) {
        await this.fireTrigger(TRIGGERS.UNREACHABLE, {
          error: pick(readErrorText(err), this.lang).slice(0, 200),
        });
      }
    }
    await this.reportStatus();
    this.notifyIfChanged();
  }

  /** The states of one device type, from the last read (index guard applied). */
  statesOf(type) {
    const ids = this.gladys.externalIds(type, PLATFORM_ID);
    const states = [];
    for (const spec of FEATURES[type]) {
      let value = spec.value(this.values);
      if (value === undefined || !Number.isFinite(value)) {
        continue;
      }
      const id = ids.feature(spec.key);
      if (spec.index) {
        const floor = this.indexFloor.get(id);
        if (floor !== undefined && value < floor) {
          logger.debug(`${spec.key}: ${value} lower than ${floor}, kept ${floor}`);
          value = floor;
        }
        this.indexFloor.set(id, value);
      }
      states.push({ device_feature_external_id: id, state: value });
    }
    return states;
  }

  /** Publish the values that changed, for the devices the user added. */
  async publishStates() {
    const states = this.deviceTypes()
      .filter((type) => this.createdDevice(type))
      .flatMap((type) => this.statesOf(type));
    if (states.length === 0) {
      return;
    }
    try {
      await this.gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
      this.issues.ok('publish', 'States accepted by Gladys again');
    } catch (err) {
      this.issues.fail('publish', `States not published: ${err.message}`);
    }
  }

  // --- Status, triggers, widget ----------------------------------------------------

  async reportStatus({ force = false } = {}) {
    let connected = false;
    let message;
    if (!this.target) {
      message =
        this.configError && this.configError.code !== 'noHost'
          ? configErrorText(this.configError)
          : localize(STATUS.notConfigured);
    } else if (this.status.reachable === false || (this.status.error && !this.status.reachable)) {
      message = localize(
        {
          en: (error) => STATUS.notAnswering.en(error.en),
          fr: (error) => STATUS.notAnswering.fr(error.fr),
          de: (error) => STATUS.notAnswering.de(error.de),
          es: (error) => STATUS.notAnswering.es(error.es),
        },
        readErrorText(this.status.error),
      );
    } else if (this.status.reachable === true) {
      connected = true;
      message = localize(STATUS.answering, this.fields);
    } else {
      return; // not read yet
    }
    const key = JSON.stringify([connected, message]);
    if (!force && key === this.lastStatus) {
      return;
    }
    this.lastStatus = key;
    try {
      await this.gladys.setConnectionStatus(connected, joinLines([message]));
    } catch (err) {
      logger.debug(`Connection status not sent: ${err.message}`);
      this.lastStatus = null;
    }
  }

  async fireTrigger(key, data) {
    logger.info(
      key === TRIGGERS.UNREACHABLE ? 'Enpal Box no longer answers' : 'Enpal Box answers again',
    );
    try {
      await this.gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.debug(`Scene event ${key} not sent: ${err.message}`);
    }
  }

  /** What the widget shows beyond the live tiles, to refresh it only on a change. */
  notifyIfChanged() {
    const v = this.values;
    const summary = JSON.stringify([
      this.status.reachable,
      v.pvToday,
      v.houseToday,
      v.gridImportToday,
      v.gridExportToday,
      Math.round((v.batteryPower ?? 0) / 100),
      Math.round((v.wallboxPower ?? 0) / 100),
    ]);
    if (summary !== this.lastSummary) {
      this.lastSummary = summary;
      this.onChange();
    }
  }

  stop() {
    this.client = null;
  }
}

/** The four-language text of a configuration mistake. */
export function configErrorText(error) {
  return localize(CONFIG_ERRORS[error.code] ?? CONFIG_ERRORS.noHost, error.params ?? {});
}
