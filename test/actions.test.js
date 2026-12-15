// The "Test the connection" button and the scene action "Read the Enpal Box
// now": a success is returned (green), every failure thrown (red) with its
// four-language message.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createBox, createWorld, realAnswer, refused } from './helpers/world.js';

test('test_connection: success with what was found', async () => {
  const world = await createWorld();
  try {
    const ack = await world.fake.action('test_connection', {});
    assert.equal(ack.success, true, JSON.stringify(ack.error));
    const message = ack.data.message ?? ack.data;
    assert.match(message.fr, /Connecté à InfluxDB v2\.10\.3 : 21 valeurs Enpal lues/);
    assert.match(message.fr, /réseau -4,18 kW/);
    assert.match(message.en, /Battery found \(87 %\)/);
    assert.match(message.es, /Wallbox encontrada/);
  } finally {
    await world.stop();
  }
});

test('test_connection: a refused token fails in red, explained', async () => {
  const world = await createWorld();
  try {
    world.box.query = realAnswer('query-bad-token');
    const ack = await world.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Échec de la connexion : jeton refusé/);
    assert.ok(!JSON.stringify(ack).includes(CONFIG.token));
  } finally {
    await world.stop();
  }
});

test('test_connection: no InfluxDB at this port, a box that does not answer', async () => {
  const world = await createWorld();
  try {
    world.box.health = { status: 200, body: '<html></html>' };
    let ack = await world.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.de, /keine InfluxDB/);
    world.box.health = refused();
    ack = await world.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.es, /la box no responde/);
  } finally {
    await world.stop();
  }
});

test('test_connection: not configured', async () => {
  const world = await createWorld({ config: { host: '192.0.2.10' } });
  try {
    const ack = await world.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /InfluxDB token/);
  } finally {
    await world.stop();
  }
});

test('read_now: reads the box and gives the main values', async () => {
  const world = await createWorld();
  try {
    const requests = world.box.requests.length;
    const ack = await world.fake.sceneAction('read_now', {});
    assert.equal(ack.success, true, JSON.stringify(ack.error));
    assert.equal(world.box.requests.length, requests + 1);
    assert.deepEqual(ack.data.outputs, {
      pv_power: 10231,
      house_power: 4535,
      grid_power: -4176,
      battery_level: 87,
    });
  } finally {
    await world.stop();
  }
});

test('read_now: fails when the box does not answer', async () => {
  const box = createBox();
  const world = await createWorld({ box });
  try {
    box.query = refused();
    const ack = await world.fake.sceneAction('read_now', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Enpal Box non lue : la box ne répond pas/);
  } finally {
    await world.stop();
  }
});
