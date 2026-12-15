import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig, pollIntervalMs, readTarget } from '../src/config.js';

const target = (raw) => readTarget(normalizeConfig(raw));

test('defaults, emptied fields and unknown values fall back', () => {
  const config = normalizeConfig({ language: 'it', poll_interval: 7, port: '', org: null });
  assert.equal(config.language, 'fr');
  assert.equal(config.poll_interval, '60');
  assert.equal(config.port, 8086);
  assert.equal(config.org, 'enpal');
  assert.equal(pollIntervalMs(normalizeConfig({ poll_interval: 300 })), 300_000);
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG });
});

test('a host, an IPv6 or a URL: the scheme and the port of a URL win', () => {
  assert.equal(target({ host: ' 192.0.2.10 ', token: 't' }).target.url, 'http://192.0.2.10:8086');
  assert.equal(
    target({ host: 'enpal-box.lan', token: 't', port: 9999 }).target.url,
    'http://enpal-box.lan:9999',
  );
  assert.equal(
    target({ host: 'https://192.0.2.10:8443/', token: 't' }).target.url,
    'https://192.0.2.10:8443',
  );
  assert.equal(
    target({ host: 'http://192.0.2.10', token: 't' }).target.url,
    'http://192.0.2.10:8086',
  );
  assert.equal(target({ host: '[fd00::1]', token: 't' }).target.url, 'http://[fd00::1]:8086');
});

test('the mistakes, in order, without echoing credentials', () => {
  assert.equal(target({}).error.code, 'noHost');
  assert.deepEqual(target({ host: 'http://me:pw@box', token: 't' }).error, {
    code: 'badHost',
    params: { host: 'http://…@box' },
  });
  assert.equal(target({ host: 'ftp://box', token: 't' }).error.code, 'badHost');
  assert.equal(target({ host: 'a b', token: 't' }).error.code, 'badHost');
  assert.equal(target({ host: 'box', token: 't', port: 70000 }).error.code, 'badPort');
  assert.equal(target({ host: 'box' }).error.code, 'noToken');
  assert.equal(target({ host: 'box', token: 't', org: 'a"b' }).error.code, 'badOrg');
  assert.equal(target({ host: 'box', token: 't', bucket: 'a\\b' }).error.code, 'badBucket');
});
