// The Enpal data points: the query, the units, the keys in two measurements
// or renamed by a firmware, the equipment a read reveals.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_KEYS, buildQuery, convert, equipmentOf, readingsOf } from '../src/enpal.js';
import { parseFluxCsv } from '../src/influx.js';
import { enpalBoxCsv, realAnswer } from './helpers/world.js';

test('the values of a real read, in W, kWh, % and °C', () => {
  const { values } = readingsOf(parseFluxCsv(realAnswer('query-enpal').body));
  assert.equal(values.pvPower, 10231);
  assert.equal(values.housePower, 4535);
  assert.equal(values.gridExport, 4176);
  assert.equal(values.batteryLevel, 87);
  assert.equal(values.batteryPower, -1520);
  assert.equal(values.batteryStored, 8.7); // 8700 Wh
  assert.equal(values.batteryTemperature, 40.7); // "Celcius", float noise trimmed
  assert.equal(values.houseToday, 27.586);
  assert.equal(values.wallboxTotal, 6522.47); // 6522470 Wh
  assert.equal(values.pvTotal, 21409.79);
  assert.deepEqual(equipmentOf(values), { battery: true, wallbox: true });
});

test('the real CSV of an Enpal Box gives its values', () => {
  const { values } = readingsOf(parseFluxCsv(enpalBoxCsv()));
  assert.equal(values.pvPower, 10231); // Power.Production.Total (system)
  assert.equal(values.batteryLevel, 100);
  assert.equal(values.batteryStored, 10);
  assert.equal(values.houseToday, 27.586);
  assert.equal(values.wallboxTotal, 6522.47);
  assert.equal(values.housePower, undefined); // not in this capture
  assert.deepEqual(equipmentOf(values), { battery: true, wallbox: true });
});

const row = (field, value, unit, measurement = 'inverter', time = '2026-01-01T00:00:00Z') => ({
  _field: field,
  _value: String(value),
  unit,
  _measurement: measurement,
  _time: time,
});

test('a renamed key (firmware 8.51 ".Inverter") and a fallback key are read', () => {
  const { values } = readingsOf([
    row('Power.Battery.Charge.Discharge.Inverter', 800, 'W'),
    row('Power.DC.Total', 2.5, 'kW'),
    row('Power.Grid.Export.Calculated', -300, 'W'),
  ]);
  assert.equal(values.batteryPower, 800);
  assert.equal(values.pvPower, 2500);
  assert.equal(values.gridExport, -300);
  // No battery card: the inverter's battery power alone is no battery.
  assert.deepEqual(equipmentOf(values), { battery: false, wallbox: false });
});

test('the preferred key wins; the same key in two measurements keeps the latest point', () => {
  const { values } = readingsOf([
    row('Power.DC.Total', 900, 'W'),
    row('Power.Production.Total', 1000, 'W', 'system'),
    row('Energy.Battery.Charge.Lifetime', 10, 'kWh', 'inverter', '2026-01-01T00:00:00Z'),
    row('Energy.Battery.Charge.Lifetime', 11, 'kWh', 'battery', '2026-01-01T00:01:00Z'),
  ]);
  assert.equal(values.pvPower, 1000);
  assert.equal(values.batteryChargeTotal, 11);
});

test('without a home consumption point, the balance of solar, grid and battery', () => {
  const { values } = readingsOf([
    row('Power.DC.Total', 5000, 'W'),
    row('Power.Grid.Export', 1000, 'W'),
    row('Power.Battery.Charge.Discharge', 1500, 'W', 'battery'),
  ]);
  assert.equal(values.housePower, 2500);
  assert.equal(readingsOf([row('Power.House.Total', 700, 'W', 'system')]).values.housePower, 700);
});

test('the same second, with and without fractions: the latest point wins', () => {
  const { values } = readingsOf([
    row('Energy.Battery.Charge.Lifetime', 12, 'kWh', 'battery', '2026-01-01T00:00:05.123Z'),
    row('Energy.Battery.Charge.Lifetime', 11, 'kWh', 'inverter', '2026-01-01T00:00:05Z'),
  ]);
  assert.equal(values.batteryChargeTotal, 12);
});

test('unknown units, text values and foreign fields are ignored', () => {
  const { values, fields } = readingsOf([
    row('Power.Consumption.Total', 5, 'VA'),
    row('Energy.Battery.Charge.Level', 'n/a', 'Percent', 'battery'),
    row('measureId', '00000000-0000', 'W', 'system'),
  ]);
  assert.deepEqual(values, {});
  assert.equal(fields, 1); // the numeric series only
  assert.equal(convert(5, undefined, { kind: 'energy', defaultUnit: 'Wh' }), 0.005);
  assert.equal(convert(5, 'MWh', { kind: 'energy' }), 5000);
  assert.equal(convert(20, 'Celsius', { kind: 'celsius' }), 20);
});

test('the query reads the last point of the known fields, the bucket escaped', () => {
  const flux = buildQuery('sol"ar\\');
  assert.match(flux, /^from\(bucket: "sol\\"ar\\\\"\)/);
  assert.match(flux, /range\(start: -2h\)/);
  assert.match(flux, /\|> last\(\)$/);
  for (const key of FIELD_KEYS) {
    assert.ok(flux.includes(`"${key}"`), key);
  }
});
