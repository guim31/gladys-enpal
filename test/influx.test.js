// The InfluxDB client against the real answers of an InfluxDB 2 container
// filled with points in the Enpal format (test/fixtures/real), and the real
// CSV of an Enpal Box published by the Home Assistant integration.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InfluxClient, InfluxError, errorOf, parseFluxCsv } from '../src/influx.js';
import { createBox, enpalBoxCsv, realAnswer, refused } from './helpers/world.js';

const client = (box, options = {}) =>
  new InfluxClient({
    url: 'http://192.0.2.10:8086',
    token: 'secret-token',
    org: 'enpal',
    fetch: box.fetch,
    ...options,
  });

test('parses the CSV of a real Flux answer (CRLF, one table per series)', () => {
  const rows = parseFluxCsv(realAnswer('query-enpal').body);
  assert.equal(rows.length, 25);
  const level = rows.find((row) => row._field === 'Energy.Battery.Charge.Level');
  assert.equal(level._value, '87');
  assert.equal(level._measurement, 'battery');
  assert.equal(level.unit, 'Percent');
  assert.equal(rows.filter((row) => row._field === 'Energy.Battery.Charge.Lifetime').length, 2);
});

test('parses the CSV of a real Enpal Box (blank lines between tables, a comment line)', () => {
  const rows = parseFluxCsv(enpalBoxCsv());
  assert.equal(rows.length, 21);
  assert.equal(rows[0]._field, 'Current.Battery');
  assert.equal(rows[0].unit, 'A');
  assert.equal(rows[17]._value, '00000000-0000-0000-0000-000000000000');
});

test('an empty answer, quotes and garbage give no row or the right fields', () => {
  assert.deepEqual(parseFluxCsv(realAnswer('query-empty').body), []);
  assert.deepEqual(parseFluxCsv(''), []);
  const rows = parseFluxCsv(',result,_field,_value\n,_result,"a,b","say ""hi"""\n');
  assert.deepEqual(rows, [{ result: '_result', _field: 'a,b', _value: 'say "hi"' }]);
});

test('the query is sent with the token, the organisation and the Flux content type', async () => {
  const box = createBox();
  await client(box).query('from(bucket: "solar")');
  const [{ url, init }] = box.requests;
  assert.equal(url, 'http://192.0.2.10:8086/api/v2/query?org=enpal');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Token secret-token');
  assert.equal(init.headers['Content-Type'], 'application/vnd.flux');
});

test('the real error answers of InfluxDB become explained codes', async () => {
  const cases = {
    'query-bad-token': 'unauthorized',
    'query-org-not-found': 'orgNotFound',
    'query-bucket-not-found': 'bucketNotFound',
  };
  for (const [name, code] of Object.entries(cases)) {
    const answer = realAnswer(name);
    await assert.rejects(client(createBox({ query: answer })).query('x'), (err) => {
      assert.ok(err instanceof InfluxError);
      assert.equal(err.code, code, name);
      assert.ok(!err.message.includes('secret-token'));
      return true;
    });
  }
  assert.equal(errorOf(502, '<html>Bad gateway</html>').code, 'notInflux');
  assert.equal(errorOf(500, '{"code":"internal error","message":"boom"}').code, 'http');
});

test('the health check gives the version, and refuses a server that is not InfluxDB', async () => {
  assert.deepEqual(await client(createBox()).health(), { version: 'v2.10.3' });
  const web = createBox({ health: { status: 200, body: '<html>Enpal</html>' } });
  await assert.rejects(client(web).health(), { code: 'notInflux' });
});

test('a refused connection and a timeout are told apart', async () => {
  await assert.rejects(client(createBox({ query: refused() })).query('x'), {
    code: 'unreachable',
    detail: 'ECONNREFUSED',
  });
  const slow = {
    fetch: (url, init) =>
      new Promise((resolve, reject) => {
        // AbortSignal.timeout does not hold the event loop (Node 22): this timer does.
        const keepAlive = setTimeout(() => {}, 5000);
        init.signal.addEventListener('abort', () => {
          clearTimeout(keepAlive);
          reject(init.signal.reason);
        });
      }),
  };
  await assert.rejects(client(slow, { timeoutMs: 20 }).query('x'), { code: 'timeout' });
});
