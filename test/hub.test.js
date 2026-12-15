// The integration end to end against the SDK's fake Gladys and a fake box
// answering the real InfluxDB answers: devices, states, index guard,
// reachability, status, triggers, calm logs, the container's own timer.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStore } from '../src/store.js';
import { HEARTBEAT_MS, TRIGGERS } from '../src/hub.js';
import { CONFIG, createBox, createWorld, realAnswer, refused } from './helpers/world.js';

const key = (state) => state.device_feature_external_id.split(':').pop();
const lastOf = (world, featureKey) => {
  const states = world.fake.states.filter((state) => key(state) === featureKey);
  return states.at(-1)?.state;
};

test('without an address: no device, a status asking for the configuration', async () => {
  const world = await createWorld({ config: {} });
  try {
    assert.deepEqual(world.fake.discoveredDevices, []);
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.fr, /Saisissez l’adresse/);
    assert.equal(world.box.requests.length, 0);
  } finally {
    await world.stop();
  }
});

test('a configuration mistake is told in the status, the token never logged', async () => {
  const world = await createWorld({ config: { host: 'http://user:pw@box', token: 't' } });
  try {
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.en, /is not an address/);
    assert.ok(!world.fake.connectionStatus.message.en.includes('pw'));
  } finally {
    await world.stop();
  }
});

test('the installation, the battery and the wallbox are discovered; states only once added', async () => {
  const world = await createWorld();
  try {
    assert.deepEqual(
      world.fake.discoveredDevices.map((device) => device.name),
      ['Installation Enpal', 'Batterie Enpal', 'Borne Enpal'],
    );
    assert.equal(world.fake.states.length, 0, 'nothing published before the user adds a device');
    assert.equal(world.fake.connectionStatus.connected, true);
    await world.addAll();
    assert.equal(lastOf(world, 'pv_power'), 10231);
    assert.equal(lastOf(world, 'grid_power'), -4176); // export
    assert.equal(lastOf(world, 'grid_export_power'), 4176);
    assert.equal(lastOf(world, 'grid_import_power'), 0);
    assert.equal(lastOf(world, 'battery_discharge_power'), 1520);
    assert.equal(lastOf(world, 'battery_charge_power'), 0);
    assert.equal(lastOf(world, 'battery_energy_remaining'), 8.7);
    assert.equal(lastOf(world, 'wallbox_power'), 3.68);
    assert.equal(lastOf(world, 'house_index'), 16360.29);
    assert.deepEqual(await world.store.get('equipment'), {
      box: 'http://192.0.2.10:8086/solar',
      battery: true,
      wallbox: true,
    });
  } finally {
    await world.stop();
  }
});

test('only the changes are published, and everything again when a device is added', async () => {
  const world = await createWorld();
  try {
    await world.addAll();
    const count = world.fake.states.length;
    await world.app.poller.cycle({ force: true });
    assert.equal(world.fake.states.length, count, 'same values: nothing new');
    const installation = world.fake.discoveredDevices[0];
    await world.fake.deviceUpdated(installation);
    assert.equal(world.fake.states.length, count + 11, 'the 11 installation values again');
    assert.ok(world.fake.widgetRefreshes.length > 0);
  } finally {
    await world.stop();
  }
});

test('a cumulative index is never published lower than before', async () => {
  const box = createBox();
  const world = await createWorld({ box });
  try {
    await world.addAll();
    const body = realAnswer('query-enpal').body.replace(',16360.29,', ',0,');
    box.query = { status: 200, body };
    await world.app.poller.cycle({ force: true });
    assert.equal(lastOf(world, 'house_index'), 16360.29);
  } finally {
    await world.stop();
  }
});

test('a lost box: one trigger after two failures, one when it is back, the status follows', async () => {
  const box = createBox();
  const world = await createWorld({ box });
  try {
    box.query = refused();
    await world.app.poller.cycle({ force: true });
    assert.equal(world.fake.sceneEvents.length, 0, 'one failure is not a loss');
    assert.equal(world.fake.connectionStatus.connected, true);
    await world.app.poller.cycle({ force: true });
    await world.app.poller.cycle({ force: true });
    assert.deepEqual(
      world.fake.sceneEvents.map((event) => event.key ?? event.type),
      [TRIGGERS.UNREACHABLE],
    );
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.fr, /la box ne répond pas.*ECONNREFUSED/);
    box.query = realAnswer('query-enpal');
    await world.app.poller.cycle({ force: true });
    assert.deepEqual(
      world.fake.sceneEvents.map((event) => event.key ?? event.type),
      [TRIGGERS.UNREACHABLE, TRIGGERS.REACHABLE],
    );
    assert.equal(world.fake.connectionStatus.connected, true);
  } finally {
    await world.stop();
  }
});

test('a wrong token at start: no trigger, the status explains it', async () => {
  const world = await createWorld({ box: createBox({ query: realAnswer('query-bad-token') }) });
  try {
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.en, /token refused/);
    assert.equal(world.fake.sceneEvents.length, 0);
    // The installation is still offered, so it can be added before the token is fixed.
    assert.deepEqual(
      world.fake.discoveredDevices.map((device) => device.name),
      ['Installation Enpal'],
    );
  } finally {
    await world.stop();
  }
});

test('a new token is judged on its first read', async () => {
  const box = createBox();
  const world = await createWorld({ box });
  try {
    assert.equal(world.fake.connectionStatus.connected, true);
    box.query = realAnswer('query-bad-token');
    await world.fake.configUpdated({ ...CONFIG, token: 'wrong' });
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.fr, /jeton refusé/);
    assert.equal(world.fake.sceneEvents.length, 0);
  } finally {
    await world.stop();
  }
});

test('a box that stopped writing is not live: status, then the trigger', async () => {
  const box = createBox();
  const world = await createWorld({ box, clock: () => Date.parse('2030-01-01T00:00:00Z') });
  try {
    // The container clock is far off: the age is judged against the InfluxDB host.
    assert.equal(world.fake.connectionStatus.connected, true);
    const { status, body } = realAnswer('query-enpal');
    // Same answer, every point stamped an hour and a half before the query.
    const stale = body.replace(/^(,_result,\d+,[^,]+,[^,]+,)[^,]+,/gm, '$12026-12-15T07:30:00Z,');
    box.query = { status, body: stale };
    await world.app.poller.cycle({ force: true });
    await world.app.poller.cycle({ force: true });
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(
      world.fake.connectionStatus.message.en,
      /no longer writes its values \(2026-12-15T07:30 UTC\)/,
    );
    assert.deepEqual(
      world.fake.sceneEvents.map((event) => event.key ?? event.type),
      [TRIGGERS.UNREACHABLE],
    );
  } finally {
    await world.stop();
  }
});

test('a restart during an outage fires no "answers again" alone', async () => {
  const box = createBox({ query: refused() });
  const world = await createWorld({ box });
  try {
    await world.app.poller.cycle({ force: true });
    box.query = realAnswer('query-enpal');
    await world.app.poller.cycle({ force: true });
    assert.equal(world.fake.connectionStatus.connected, true);
    assert.deepEqual(world.fake.sceneEvents, []);
  } finally {
    await world.stop();
  }
});

test('forced reads never run two queries at once', async () => {
  const box = createBox();
  let running = 0;
  let most = 0;
  const answer = box.query;
  const slowQuery = async () => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running -= 1;
    return answer;
  };
  box.fetch = async (url, init) => {
    const reply = String(url).includes('/health') ? box.health : await slowQuery();
    box.requests.push({ url: String(url), init });
    return new Response(reply.body, { status: reply.status });
  };
  const world = await createWorld({ box });
  try {
    await Promise.all([1, 2, 3].map(() => world.app.poller.cycle({ force: true })));
    assert.equal(most, 1);
  } finally {
    await world.stop();
  }
});

test('the equipment of another box is not kept', async () => {
  const store = new MemoryStore({
    equipment: { box: 'http://198.51.100.7:8086/solar', battery: true, wallbox: true },
  });
  const world = await createWorld({ store, box: createBox({ query: refused() }) });
  try {
    assert.deepEqual(
      world.fake.discoveredDevices.map((device) => device.name),
      ['Installation Enpal'],
    );
  } finally {
    await world.stop();
  }
});

test('no recent value: a status saying so', async () => {
  const world = await createWorld({ box: createBox({ query: realAnswer('query-empty') }) });
  try {
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.de, /keine Enpal-Werte/);
  } finally {
    await world.stop();
  }
});

test('the battery and the wallbox seen once stay published when the box is silent', async () => {
  const store = new MemoryStore({
    equipment: { box: 'http://192.0.2.10:8086/solar', battery: true, wallbox: false },
  });
  const world = await createWorld({ store, box: createBox({ query: refused() }) });
  try {
    assert.deepEqual(
      world.fake.discoveredDevices.map((device) => device.name),
      ['Installation Enpal', 'Batterie Enpal'],
    );
  } finally {
    await world.stop();
  }
});

test('the feature names follow the language of the configuration', async () => {
  const world = await createWorld({ config: { ...CONFIG, language: 'de' } });
  try {
    const [installation] = world.fake.discoveredDevices;
    assert.equal(installation.name, 'Enpal-Anlage');
    assert.equal(installation.features[0].name, 'Solarerzeugung');
  } finally {
    await world.stop();
  }
});

test('the container reads the box on its own timer, without the core polling', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const world = await createWorld({ config: { ...CONFIG, poll_interval: '30' }, timers: true });
  try {
    const before = world.box.requests.length;
    t.mock.timers.tick(30_000);
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(world.box.requests.length, before + 1);
    assert.ok(world.fake.discoveredDevices.every((device) => device.should_poll === false));
  } finally {
    await world.stop();
  }
});

test('a normal read cycle writes nothing at the info level', async (t) => {
  const world = await createWorld();
  try {
    await world.addAll();
    const lines = [];
    t.mock.method(process.stdout, 'write', (chunk) => {
      lines.push(String(chunk));
      return true;
    });
    await world.app.poller.cycle({ force: true });
    t.mock.restoreAll();
    assert.deepEqual(
      lines.filter((line) => line.includes('[INFO]')),
      [],
    );
  } finally {
    await world.stop();
  }
});

test('the heartbeat is six hours', () => {
  assert.equal(HEARTBEAT_MS, 6 * 3600 * 1000);
});
