// -----------------------------------------------------------------------------
// Conformity with the Gladys core, on every device discovered from realistic
// fixtures: an Enpal Box with battery and wallbox (real InfluxDB answer), a
// box with neither, in every feature-name language.
//
// The table (test/fixtures/gladys-feature-table.json) is extracted from the
// core code: a category/type couple missing there shows as "undefined" or
// without icon in Gladys, a poll frequency outside its list is a 400 on
// discovery, a feature without min/max is a 422 on "Add to Gladys".
// Do not loosen this test to make it pass: fix the integration.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CONFIG, createBox, createWorld, realAnswer } from './helpers/world.js';

const table = JSON.parse(
  await readFile(new URL('./fixtures/gladys-feature-table.json', import.meta.url), 'utf8'),
);

/** The real answer, without the battery and wallbox series. */
const solarOnly = () => {
  const { status, body } = realAnswer('query-enpal');
  const lines = body
    .split('\r\n')
    .filter((line) => !/,(battery|wallbox),/.test(line) && !/Battery/.test(line));
  return { status, body: lines.join('\r\n') };
};

const systems = {
  full: { query: () => realAnswer('query-enpal'), devices: 3 },
  solarOnly: { query: solarOnly, devices: 1 },
};

const scenarios = [];
for (const [system, spec] of Object.entries(systems)) {
  for (const language of ['en', 'fr', 'de', 'es']) {
    scenarios.push({ system, spec, language });
  }
}

for (const { system, spec, language } of scenarios) {
  test(`every discovered device follows the Gladys rules (${system}, ${language})`, async () => {
    const world = await createWorld({
      config: { ...CONFIG, language },
      box: createBox({ query: spec.query() }),
    });
    try {
      const devices = world.fake.discoveredDevices;
      assert.equal(devices.length, spec.devices, 'every device of the box is discovered');
      const deviceIds = new Set();

      for (const device of devices) {
        const where = device.name;
        assert.ok(!deviceIds.has(device.external_id), `${where}: duplicate device external_id`);
        deviceIds.add(device.external_id);

        // should_poll: true if and only if poll_frequency is provided, in ms.
        if (device.poll_frequency === undefined) {
          assert.notEqual(device.should_poll, true, `${where}: should_poll without poll_frequency`);
        } else {
          assert.equal(device.should_poll, true, `${where}: poll_frequency without should_poll`);
          assert.ok(
            table.poll_frequencies_ms.includes(device.poll_frequency),
            `${where}: poll_frequency ${device.poll_frequency} is not one of ${table.poll_frequencies_ms}`,
          );
        }

        assert.ok(device.features.length > 0, `${where}: no feature`);
        const externalIds = new Set();
        const names = new Set();
        for (const feature of device.features) {
          const at = `${where} / ${feature.name}`;
          const pair = table.pairs[`${feature.category}/${feature.type}`];
          assert.ok(
            pair,
            `${at}: ${feature.category}/${feature.type} is not a couple Gladys knows`,
          );
          assert.ok(
            pair.label_en && pair.label_fr && pair.icon,
            `${at}: couple without label or icon`,
          );

          assert.equal(typeof feature.min, 'number', `${at}: min must be a number`);
          assert.equal(typeof feature.max, 'number', `${at}: max must be a number`);
          assert.ok(
            Number.isFinite(feature.min) && Number.isFinite(feature.max),
            `${at}: finite min/max`,
          );
          assert.ok(feature.min <= feature.max, `${at}: min > max`);
          assert.equal(typeof feature.read_only, 'boolean', `${at}: read_only must be a boolean`);
          assert.equal(
            typeof feature.has_feedback,
            'boolean',
            `${at}: has_feedback must be a boolean`,
          );
          if (feature.unit !== undefined) {
            assert.ok(table.units.includes(feature.unit), `${at}: unknown unit ${feature.unit}`);
            const allowed = table.units_by_category[feature.category];
            if (allowed) {
              assert.ok(
                allowed.includes(feature.unit),
                `${at}: ${feature.unit} for ${feature.category}`,
              );
            }
          }

          assert.ok(!externalIds.has(feature.external_id), `${at}: duplicate external_id`);
          externalIds.add(feature.external_id);
          assert.ok(feature.external_id.startsWith(`${device.external_id}:`), `${at}: foreign id`);
          assert.ok(!names.has(feature.name), `${at}: duplicate feature name on the device`);
          names.add(feature.name);
          assert.ok(feature.name.length <= 40, `${at}: name longer than 40 characters`);
          // A signed power needs symmetric bounds (the gauge needle).
          if (feature.min < 0 && feature.unit === 'watt') {
            assert.equal(feature.min, -feature.max, `${at}: asymmetric signed bounds`);
          }
        }
      }
    } finally {
      await world.stop();
    }
  });
}

test('every feature is read only, and none is a switch an assistant could flip', async () => {
  const world = await createWorld();
  try {
    for (const feature of world.fake.discoveredDevices.flatMap((device) => device.features)) {
      assert.equal(feature.read_only, true, feature.external_id);
      assert.notEqual(feature.category, 'switch');
    }
  } finally {
    await world.stop();
  }
});

test('energy tracking: only the home consumption is a consumption index', async () => {
  const world = await createWorld();
  try {
    const features = world.fake.discoveredDevices.flatMap((device) => device.features);
    const consumption = features.filter(
      (feature) =>
        (feature.category === 'energy-sensor' &&
          ['index', 'energy', 'daily-consumption', 'thirty-minutes-consumption'].includes(
            feature.type,
          )) ||
        (feature.category === 'switch' && feature.type === 'energy'),
    );
    assert.deepEqual(
      consumption.map((feature) => feature.external_id.split(':').pop()),
      ['house_index'],
    );
    const production = features.filter(
      (feature) => feature.category === 'energy-production-sensor' && feature.type === 'index',
    );
    assert.deepEqual(
      production.map((feature) => feature.external_id.split(':').pop()),
      ['pv_index'],
    );
  } finally {
    await world.stop();
  }
});
