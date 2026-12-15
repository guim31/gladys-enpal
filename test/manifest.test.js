// -----------------------------------------------------------------------------
// Consistency checks between `gladys-assistant-integration.json` and the code.
// The manifest is validated by the store indexer, but nothing there can know
// which handlers the code actually registers — these tests keep both in sync.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTION_KEYS, SCENE_ACTION_KEYS } from '../src/actions.js';
import { registerHandlers } from '../src/app.js';
import { DEFAULT_CONFIG, POLL_INTERVALS } from '../src/config.js';
import { TRIGGERS } from '../src/hub.js';
import { LANGUAGES } from '../src/i18n.js';
import { MemoryStore } from '../src/store.js';
import { HIDE_OPTIONS, WIDGET_KEY } from '../src/widgets.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

const allFields = [
  ...(manifest.config_schema ?? []),
  ...[
    ...(manifest.actions ?? []),
    ...(manifest.scene_triggers ?? []),
    ...(manifest.scene_actions ?? []),
  ].flatMap((item) => item.fields ?? []),
  ...(manifest.widgets ?? []).flatMap((widget) => widget.settings ?? []),
];

// The handlers the integration actually registers on the SDK.
const registered = createFakeGladys();
const app = registerHandlers(registered, { store: new MemoryStore(), timers: false });
await app.stop();
const handlerKeys = (prefix) =>
  Object.keys(registered.handlers)
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));

const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const field = (key) => manifest.config_schema.find((entry) => entry.key === key);

function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

test('the identity of the integration', () => {
  assert.equal(manifest.name, 'Enpal');
  assert.equal(manifest.type, 'device');
  assert.deepEqual(manifest.transports, ['local']);
  assert.deepEqual(manifest.categories, ['energy']);
  assert.deepEqual(manifest.countries, ['DE']);
  assert.equal(manifest.docker_image, `ghcr.io/guim31/gladys-enpal:${manifest.version}`);
  assert.equal(
    manifest.cover_image,
    'https://raw.githubusercontent.com/guim31/gladys-enpal/main/cover.png',
  );
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  assert.equal(manifest.version, pkg.version);
  assert.ok(manifest.docker_image.endsWith(`:${manifest.version}`));
});

test('countries requires Gladys >= 5.3.0 (and widgets, triggers, actions >= 5.1.0)', () => {
  const [major, minor] = minGladysVersion();
  assert.ok(major > 5 || (major === 5 && minor >= 3), manifest.gladys_version);
  assert.ok(!JSON.stringify(manifest.widgets).includes('"fields"'));
});

test('every action of the manifest has a handler, and vice versa', () => {
  assert.deepEqual(keysOf(manifest.actions), Object.values(ACTION_KEYS));
  assert.deepEqual(handlerKeys('action:'), Object.values(ACTION_KEYS));
});

test('every widget has its handler, and its hide options are the code ones', () => {
  assert.deepEqual(keysOf(manifest.widgets), [WIDGET_KEY]);
  assert.deepEqual(handlerKeys('widget:'), [WIDGET_KEY]);
  const hide = manifest.widgets[0].settings.find((entry) => entry.key === 'hide');
  assert.equal(hide.type, 'multi_select');
  assert.deepEqual(
    hide.options.map((option) => option.value),
    HIDE_OPTIONS,
  );
});

test('the scene triggers the code fires are the declared ones', () => {
  assert.deepEqual(keysOf(manifest.scene_triggers).sort(), Object.values(TRIGGERS).sort());
});

test('every scene action has a handler, and its outputs are the returned ones', () => {
  assert.deepEqual(keysOf(manifest.scene_actions), Object.values(SCENE_ACTION_KEYS));
  assert.deepEqual(handlerKeys('sceneAction:'), Object.values(SCENE_ACTION_KEYS));
  assert.deepEqual(keysOf(manifest.scene_actions[0].outputs), [
    'pv_power',
    'house_power',
    'grid_power',
    'battery_level',
  ]);
});

test('config_schema defaults stay consistent with DEFAULT_CONFIG', () => {
  for (const entry of manifest.config_schema) {
    if (entry.default !== undefined) {
      assert.equal(DEFAULT_CONFIG[entry.key], entry.default, `DEFAULT_CONFIG.${entry.key}`);
    }
  }
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    assert.ok(field(key), `DEFAULT_CONFIG.${key} is not in the manifest`);
  }
});

test('the select options are the values the code knows', () => {
  const values = (key) => field(key).options.map((option) => option.value);
  assert.deepEqual(values('language'), LANGUAGES);
  assert.deepEqual(values('poll_interval'), POLL_INTERVALS);
});

test('number fields: integer bounds and defaults (the form renders them without a step)', () => {
  for (const entry of allFields.filter((candidate) => candidate.type === 'number')) {
    for (const key of ['min', 'max', 'default']) {
      if (entry[key] !== undefined) {
        assert.ok(Number.isInteger(entry[key]), `${entry.key}.${key}`);
      }
    }
  }
});

test('the token is a secret of the configuration, never an action field', () => {
  assert.equal(field('token').type, 'secret');
  for (const action of [...manifest.actions, ...manifest.scene_actions]) {
    assert.ok(!(action.fields ?? []).some((entry) => entry.type === 'secret'), action.key);
  }
});

test('section fields are purely presentational', () => {
  for (const section of manifest.config_schema.filter((entry) => entry.type === 'section')) {
    assert.equal(section.required, undefined);
    assert.equal(section.default, undefined);
    assert.ok(!(section.key in DEFAULT_CONFIG));
    for (const link of section.links ?? []) {
      assert.match(link.url, /^https:\/\//);
    }
  }
});

test('the catalog description holds 10 to 100 characters in every language', () => {
  for (const [lang, text] of Object.entries(manifest.description)) {
    assert.ok(text.length >= 10 && text.length <= 100, `description.${lang}: ${text.length}`);
  }
});

test('every placeholder is a multi-language object', () => {
  for (const entry of allFields.filter((candidate) => candidate.placeholder !== undefined)) {
    assert.equal(typeof entry.placeholder, 'object', entry.key);
    assert.ok(entry.placeholder.en, entry.key);
  }
});
