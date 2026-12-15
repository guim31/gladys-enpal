// -----------------------------------------------------------------------------
// The Gladys devices of an Enpal installation and their features.
//
// - The installation: solar production, home consumption, grid exchange
//   (signed, then import and export apart), today's solar production and home
//   consumption, and the cumulative indexes of energy tracking.
// - The battery, when the box reports one: level, charge and discharge power,
//   energy stored, cumulative charge and discharge, temperature.
// - The Enpal wallbox, when the box reports one: charging power and energy
//   charged, read only (its commands are not in the database).
//
// The box gives no serial number in its database: one box per integration,
// fixed platform ids. Feature keys are forever (they make the external ids).
//
// Energy tracking (Gladys 5.2+): the core derives the 30-minute consumption
// and its cost from every `energy-sensor/index` and attaches it to the main
// meter, so only the home consumption uses that category; the grid and
// battery indexes have their own categories, the solar index is a production
// index. Today's home consumption is an `energy-sensor/index-today`, which the
// core does not count (a `daily-consumption` would be counted twice).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as C,
  DEVICE_FEATURE_TYPES as T,
  DEVICE_FEATURE_UNITS as U,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPES = ['installation', 'battery', 'wallbox'];
export const PLATFORM_ID = 'enpal-box';

/** Display bounds (Gladys never enforces them on a sensor; the gauge uses them). */
const POWER_MAX = 30_000;
const BATTERY_POWER_MAX = 15_000;
const DAY_MAX = 1_000;
const INDEX_MAX = 1_000_000_000;

const positive = (value) => (value === undefined ? undefined : Math.max(0, value));
const negativePart = (value) => (value === undefined ? undefined : Math.max(0, -value));
const minus = (value) => (value === undefined ? undefined : value === 0 ? 0 : -value);

const feature = (key, category, type, unit, min, max, value, extra = {}) => ({
  key,
  category,
  type,
  unit,
  min,
  max,
  value,
  ...extra,
});

/** Feature definitions by device type. `index`: a cumulative value, never published lower. */
export const FEATURES = {
  installation: [
    feature(
      'pv_power',
      C.ENERGY_PRODUCTION_SENSOR,
      T.ENERGY_PRODUCTION_SENSOR.POWER,
      U.WATT,
      0,
      POWER_MAX,
      (v) => positive(v.pvPower),
    ),
    feature(
      'house_power',
      C.HOME_OUTPUT_SENSOR,
      T.HOME_OUTPUT_SENSOR.POWER,
      U.WATT,
      0,
      POWER_MAX,
      (v) => positive(v.housePower),
    ),
    // Import positive, export negative, as the core labels the couple.
    feature('grid_power', C.GRID_SENSOR, T.GRID_SENSOR.POWER, U.WATT, -POWER_MAX, POWER_MAX, (v) =>
      minus(v.gridExport),
    ),
    feature(
      'grid_import_power',
      C.GRID_SENSOR,
      T.GRID_SENSOR.INPUT_POWER,
      U.WATT,
      0,
      POWER_MAX,
      (v) => negativePart(v.gridExport),
    ),
    feature(
      'grid_export_power',
      C.GRID_SENSOR,
      T.GRID_SENSOR.OUTPUT_POWER,
      U.WATT,
      0,
      POWER_MAX,
      (v) => positive(v.gridExport),
    ),
    feature(
      'pv_today',
      C.ENERGY_PRODUCTION_SENSOR,
      T.ENERGY_PRODUCTION_SENSOR.DAILY_PRODUCTION,
      U.KILOWATT_HOUR,
      0,
      DAY_MAX,
      (v) => positive(v.pvToday),
    ),
    feature(
      'house_today',
      C.ENERGY_SENSOR,
      T.ENERGY_SENSOR.INDEX_TODAY,
      U.KILOWATT_HOUR,
      0,
      DAY_MAX,
      (v) => positive(v.houseToday),
    ),
    feature(
      'pv_index',
      C.ENERGY_PRODUCTION_SENSOR,
      T.ENERGY_PRODUCTION_SENSOR.INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.pvTotal),
      { index: true },
    ),
    feature(
      'house_index',
      C.ENERGY_SENSOR,
      T.ENERGY_SENSOR.INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.houseTotal),
      { index: true },
    ),
    feature(
      'grid_import_index',
      C.GRID_SENSOR,
      T.GRID_SENSOR.INPUT_INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.gridImportTotal),
      { index: true },
    ),
    feature(
      'grid_export_index',
      C.GRID_SENSOR,
      T.GRID_SENSOR.OUTPUT_INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.gridExportTotal),
      { index: true },
    ),
  ],
  battery: [
    feature(
      'battery_level',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.BATTERY_LEVEL,
      U.PERCENT,
      0,
      100,
      (v) => v.batteryLevel,
    ),
    feature(
      'battery_charge_power',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.CHARGE_POWER,
      U.WATT,
      0,
      BATTERY_POWER_MAX,
      (v) => positive(v.batteryPower),
    ),
    feature(
      'battery_discharge_power',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.DISCHARGE_POWER,
      U.WATT,
      0,
      BATTERY_POWER_MAX,
      (v) => negativePart(v.batteryPower),
    ),
    feature(
      'battery_energy_remaining',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.BATTERY_ENERGY_REMAINING,
      U.KILOWATT_HOUR,
      0,
      100,
      (v) => (v.batteryStored === undefined ? undefined : Math.round(v.batteryStored * 100) / 100),
    ),
    feature(
      'battery_charge_index',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.CHARGE_INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.batteryChargeTotal),
      { index: true },
    ),
    feature(
      'battery_discharge_index',
      C.BATTERY_STORAGE,
      T.BATTERY_STORAGE.DISCHARGE_INDEX,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.batteryDischargeTotal),
      { index: true },
    ),
    feature(
      'battery_temperature',
      C.DEVICE_TEMPERATURE_SENSOR,
      T.SENSOR.DECIMAL,
      U.CELSIUS,
      -40,
      100,
      (v) => v.batteryTemperature,
    ),
  ],
  wallbox: [
    feature(
      'wallbox_power',
      C.ELECTRICAL_VEHICLE_CHARGE,
      T.ELECTRICAL_VEHICLE_CHARGE.CHARGE_POWER,
      U.KILOWATT,
      0,
      50,
      (v) => (v.wallboxPower === undefined ? undefined : Math.max(0, v.wallboxPower) / 1000),
    ),
    feature(
      'wallbox_energy',
      C.ELECTRICAL_VEHICLE_CHARGE,
      T.ELECTRICAL_VEHICLE_CHARGE.CHARGE_ENERGY_CONSUMPTION_TOTAL,
      U.KILOWATT_HOUR,
      0,
      INDEX_MAX,
      (v) => positive(v.wallboxTotal),
      { index: true },
    ),
  ],
};

/**
 * The discovery payload of one device.
 * @param {object} gladys GladysIntegration
 * @param {string} type one of DEVICE_TYPES
 * @param {{ deviceName: Record<string, string>, names: Record<string, string> }} texts in the configured language
 */
export function buildDevice(gladys, type, { deviceName, names }) {
  const ids = gladys.externalIds(type, PLATFORM_ID);
  return {
    name: deviceName,
    external_id: ids.device,
    model: `Enpal ${type}`,
    // The container reads the box at the pace of the configuration (15 s to
    // 5 min): no polling by the core (see src/poller.js).
    should_poll: false,
    features: FEATURES[type].map((spec) => ({
      name: names[spec.key],
      external_id: ids.feature(spec.key),
      category: spec.category,
      type: spec.type,
      unit: spec.unit,
      min: spec.min,
      max: spec.max,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    })),
  };
}
