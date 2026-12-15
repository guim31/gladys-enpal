// The "Enpal overview" widget: within the core budget, bound to the features
// the integration publishes, the name given in Gladys, the blocks that can be
// hidden.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { WIDGET_KEY } from '../src/widgets.js';
import { createBox, createWorld, refused } from './helpers/world.js';

const get = async (world, settings = {}, language = 'fr') => {
  const ack = await world.fake.widgetGet(WIDGET_KEY, { settings, language, units: 'metric' });
  assert.equal(ack.success, true, JSON.stringify(ack.error));
  return ack.data.content ?? ack.data;
};

test('before the installation is added: an explanation', async () => {
  const world = await createWorld();
  try {
    const content = await get(world);
    assert.deepEqual(validateWidgetContent(content), []);
    assert.equal(content.components.length, 1);
    assert.match(content.components[0].text.fr, /onglet Découverte/);
  } finally {
    await world.stop();
  }
});

test('the full widget: heading, live tiles bound to real features, today and battery', async () => {
  const world = await createWorld();
  try {
    await world.addAll();
    const installation = world.fake.discoveredDevices[0];
    await world.fake.deviceUpdated({ ...installation, name: 'Toit sud' });
    const content = await get(world);
    assert.deepEqual(validateWidgetContent(content), []);
    assert.equal(content.components[0].text, 'Toit sud');
    const featureIds = new Set(
      world.fake.discoveredDevices.flatMap((device) => device.features.map((f) => f.external_id)),
    );
    const tiles = content.components.filter((c) => c.device_feature);
    assert.equal(tiles.length, 4);
    for (const tile of tiles) {
      assert.ok(featureIds.has(tile.device_feature), tile.device_feature);
    }
    const status = content.components.find((c) => c.type === 'status');
    const rows = Object.fromEntries(status.items.map((item) => [item.label, item.value]));
    assert.equal(rows['Produit aujourd’hui'], '24,8 kWh');
    assert.equal(rows.Batterie, 'En décharge, 1,5 kW');
    assert.equal(rows.Borne, 'En charge, 3,7 kW');
    assert.ok(content.components.length <= 8);
  } finally {
    await world.stop();
  }
});

test('the optional blocks can be hidden', async () => {
  const world = await createWorld();
  try {
    await world.addAll();
    const content = await get(world, { hide: ['today', 'battery', 'wallbox'] }, 'en');
    assert.deepEqual(validateWidgetContent(content), []);
    assert.equal(content.components.filter((c) => c.type === 'gauge').length, 0);
    assert.equal(content.components.filter((c) => c.type === 'status').length, 0);
  } finally {
    await world.stop();
  }
});

test('a silent box is shown in red', async () => {
  const box = createBox();
  const world = await createWorld({ box });
  try {
    await world.addAll();
    box.query = refused();
    await world.app.poller.cycle({ force: true });
    await world.app.poller.cycle({ force: true });
    const content = await get(world, { hide: ['today', 'battery', 'wallbox'] }, 'de');
    const status = content.components.find((c) => c.type === 'status');
    assert.deepEqual(status.items, [
      { label: 'Enpal Box', value: 'Antwortet nicht', color: 'danger' },
    ]);
  } finally {
    await world.stop();
  }
});
