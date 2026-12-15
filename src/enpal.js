// -----------------------------------------------------------------------------
// What the Enpal Box writes in its InfluxDB, and how to read it.
//
// The box (InfluxDB 2, bucket "solar") keeps one series per data point:
// measurement = the card of its local page /deviceMessages (inverter,
// battery, powerSensor, system, wallbox, iot...), field = the dotted key of
// that page ("Power.DC.Total"), plus a "unit" tag (W, kW, Wh, kWh, Percent,
// "Celcius" sic, None). Only numbers are stored: no serial number, no
// wallbox status text. Source: the Home Assistant integration
// derolli1976/enpal (MIT), its influx_client.py and its real fixtures
// (firmware Solar Rel. 8.51.1, InfluxDB 2.8.0).
//
// Some keys live in two measurements (Energy.Battery.Charge.Lifetime in
// battery and inverter), and firmware 8.51 renamed some with an ".Inverter"
// suffix: each value below lists its keys in order of preference, the first
// one found wins, whatever its measurement.
//
// Signs (Huawei convention, which Enpal relays): Power.Grid.Export > 0 when
// the house feeds the grid, < 0 when it draws from it; Power.Battery.Charge.
// Discharge > 0 when the battery charges, < 0 when it discharges.
// -----------------------------------------------------------------------------

/** How far back the query looks: an older series is stale. */
export const QUERY_RANGE = '-2h';

/**
 * A box whose newest point is older than this has stopped writing: its values
 * are not live any more. (One series alone may stay unchanged far longer: the
 * box writes some only when they change.)
 */
export const STALE_AFTER_MS = 15 * 60 * 1000;

/**
 * The values the integration reads: name → { keys, kind }.
 * kind: power (published in W), energy (kWh), percent, celsius.
 */
export const VALUES = {
  pvPower: { keys: ['Power.Production.Total', 'Power.DC.Total'], kind: 'power' },
  housePower: { keys: ['Power.Consumption.Total', 'Power.House.Total'], kind: 'power' },
  gridExport: {
    keys: ['Power.Grid.Export', 'Power.Grid.Export.Calculated', 'Power.Grid.Export.Huawei'],
    kind: 'power',
  },
  pvToday: { keys: ['Energy.Production.Total.Day'], kind: 'energy' },
  houseToday: { keys: ['Energy.Consumption.Total.Day'], kind: 'energy' },
  gridImportToday: { keys: ['Energy.Grid.Import.Day'], kind: 'energy' },
  gridExportToday: { keys: ['Energy.Grid.Export.Day'], kind: 'energy' },
  pvTotal: { keys: ['Energy.Production.Total.Lifetime'], kind: 'energy' },
  houseTotal: { keys: ['Energy.Consumption.Total.Lifetime'], kind: 'energy' },
  gridImportTotal: { keys: ['Energy.Grid.Import.Lifetime'], kind: 'energy' },
  gridExportTotal: { keys: ['Energy.Grid.Export.Lifetime'], kind: 'energy' },

  batteryLevel: { keys: ['Energy.Battery.Charge.Level'], kind: 'percent' },
  batteryPower: {
    keys: ['Power.Battery.Charge.Discharge', 'Power.Battery.Charge.Discharge.Inverter'],
    kind: 'power',
  },
  batteryStored: { keys: ['Energy.Battery.Charge.Load'], kind: 'energy', defaultUnit: 'Wh' },
  batteryChargeToday: {
    keys: ['Energy.Battery.Charge.Day', 'Energy.Battery.Charge.Day.Inverter'],
    kind: 'energy',
  },
  batteryDischargeToday: {
    keys: ['Energy.Battery.Discharge.Day', 'Energy.Battery.Discharge.Day.Inverter'],
    kind: 'energy',
  },
  batteryChargeTotal: { keys: ['Energy.Battery.Charge.Lifetime'], kind: 'energy' },
  batteryDischargeTotal: { keys: ['Energy.Battery.Discharge.Lifetime'], kind: 'energy' },
  batteryTemperature: { keys: ['Temperature.Battery'], kind: 'celsius' },

  wallboxPower: { keys: ['Power.Wallbox.Connector.1.Charging'], kind: 'power' },
  wallboxTotal: {
    keys: ['Energy.Wallbox.Connector.1.Charged.Total'],
    kind: 'energy',
    defaultUnit: 'Wh',
  },
};

/** The values whose presence reveals a battery, a wallbox. */
export const BATTERY_MARKERS = ['batteryLevel'];
export const WALLBOX_MARKERS = ['wallboxPower', 'wallboxTotal'];

/** Every field key the query asks for. */
export const FIELD_KEYS = [...new Set(Object.values(VALUES).flatMap((value) => value.keys))];

/** A string for a Flux string literal. */
const fluxString = (text) => `"${String(text).replace(/[\\"]/g, (char) => `\\${char}`)}"`;

/**
 * The Flux query of one read: the last point of every series the integration
 * uses, over the last two hours (the box writes every few seconds).
 * @param {string} bucket
 */
export function buildQuery(bucket) {
  return [
    `from(bucket: ${fluxString(bucket)})`,
    `  |> range(start: ${QUERY_RANGE})`,
    `  |> filter(fn: (r) => contains(value: r._field, set: [${FIELD_KEYS.map(fluxString).join(', ')}]))`,
    '  |> last()',
  ].join('\n');
}

const POWER_FACTORS = { w: 1, kw: 1000, mw: 1_000_000 };
const ENERGY_FACTORS = { wh: 0.001, kwh: 1, mwh: 1000 };

/**
 * One value in the unit the integration publishes, or undefined.
 * @param {number} raw
 * @param {string | undefined} unitTag the "unit" tag of the series
 * @param {{ kind: string, defaultUnit?: string }} spec
 */
export function convert(raw, unitTag, spec) {
  const unit = String(unitTag || spec.defaultUnit || '')
    .trim()
    .toLowerCase();
  switch (spec.kind) {
    case 'power': {
      const factor = POWER_FACTORS[unit || 'w'];
      return factor === undefined ? undefined : Math.round(raw * factor);
    }
    case 'energy': {
      const factor = ENERGY_FACTORS[unit || 'kwh'];
      return factor === undefined ? undefined : round(raw * factor, 3);
    }
    case 'percent':
      return unit === '' || unit === 'percent' || unit === '%' ? round(raw, 1) : undefined;
    case 'celsius':
      return ['', 'celcius', 'celsius', '°c'].includes(unit) ? round(raw, 1) : undefined;
    default:
      return undefined;
  }
}

/**
 * The readings of one query: value name → { value, time }.
 * @param {Array<Record<string, string>>} rows rows of the Flux answer
 * @returns {{ values: Record<string, number>, times: Record<string, string>, fields: number }}
 */
export function readingsOf(rows) {
  const byKey = new Map();
  for (const row of rows) {
    const key = row._field;
    const raw = Number(row._value);
    if (!key || row._value === '' || !Number.isFinite(raw)) {
      continue;
    }
    const previous = byKey.get(key);
    // Two measurements, same key: keep the most recent point.
    if (!previous || (Date.parse(row._time) || 0) > (Date.parse(previous.time) || 0)) {
      byKey.set(key, { raw, unit: row.unit, time: row._time });
    }
  }
  const values = {};
  const times = {};
  for (const [name, spec] of Object.entries(VALUES)) {
    for (const key of spec.keys) {
      const point = byKey.get(key);
      if (!point) {
        continue;
      }
      const value = convert(point.raw, point.unit, spec);
      if (value !== undefined) {
        values[name] = value;
        times[name] = point.time;
        break;
      }
    }
  }
  // No home consumption point: the balance of solar, grid and battery.
  if (
    values.housePower === undefined &&
    values.pvPower !== undefined &&
    values.gridExport !== undefined
  ) {
    values.housePower = Math.max(
      0,
      values.pvPower - values.gridExport - (values.batteryPower ?? 0),
    );
  }
  const newest = Math.max(0, ...[...byKey.values()].map((point) => Date.parse(point.time) || 0));
  // The end of the query range is the "now" of the InfluxDB host: comparing
  // the points with it, not with the container clock, survives a clock drift.
  const serverNow = Math.max(0, ...rows.map((row) => Date.parse(row._stop) || 0));
  return { values, times, fields: byKey.size, newest, serverNow };
}

/** What a read reveals: a battery, a wallbox. */
export function equipmentOf(values) {
  return {
    battery: BATTERY_MARKERS.some((name) => values[name] !== undefined),
    wallbox: WALLBOX_MARKERS.some((name) => values[name] !== undefined),
  };
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
