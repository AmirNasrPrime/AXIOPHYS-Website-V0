import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandler, summarize } from './index.mjs';

const fixed = Date.parse('2026-11-28T12:34:00Z');
const event = (method, path, extra = {}) => ({
  requestContext: { http: { method, sourceIp: '8.8.8.8' } },
  rawPath: path,
  headers: { origin: 'https://axiophys.com', 'user-agent': 'Mozilla/5.0' },
  ...extra
});

test('a visit records only a country and hourly count', async () => {
  const calls = [];
  const handler = createHandler({
    db: { send: async command => { calls.push(command.input); return {}; } },
    countryForIp: async ip => { assert.equal(ip, '8.8.8.8'); return 'US'; },
    now: () => fixed
  });
  const result = await handler(event('POST', '/visit'));
  assert.equal(result.statusCode, 204);
  assert.deepEqual(calls[0].Key, { site: 'axiophys', hourCountry: '2026-11-28T12#US' });
  assert.ok(!JSON.stringify(calls[0]).includes('8.8.8.8'));
});

test('unknown origins and crawlers cannot add visits', async () => {
  const db = { send: async () => { throw Error('Unexpected write'); } };
  const handler = createHandler({ db, countryForIp: async () => 'US', now: () => fixed });
  assert.equal((await handler(event('POST', '/visit', { headers: { origin: 'https://example.com', 'user-agent': 'Mozilla/5.0' } }))).statusCode, 403);
  assert.equal((await handler(event('POST', '/visit', { headers: { origin: 'https://axiophys.com', 'user-agent': 'Googlebot' } }))).statusCode, 204);
});

test('statistics aggregate paginated country counts without exposing visitor data', async () => {
  const queries = [];
  const pages = [
    { Items: [{ hourCountry: '2026-11-28T11#US', visits: 3 }], LastEvaluatedKey: { site: 'prime-cae', hourCountry: 'next' } },
    { Items: [{ hourCountry: '2026-11-28T12#US', visits: 2 }, { hourCountry: '2026-11-28T12#CA', visits: 1 }] }
  ];
  const handler = createHandler({ db: { send: async command => { queries.push(command.input); return pages.shift(); } }, now: () => fixed });
  const result = await handler(event('GET', '/stats', { queryStringParameters: { site: 'prime-cae', period: 'day' } }));
  assert.equal(result.statusCode, 200);
  const data = JSON.parse(result.body);
  assert.deepEqual(data.locations, [{ code: 'US', visits: 5 }, { code: 'CA', visits: 1 }]);
  assert.equal(data.total, 6);
  assert.equal(data.countries, 2);
  assert.equal(queries[1].ExclusiveStartKey.hourCountry, 'next');
  assert.equal(queries[0].ExpressionAttributeValues[':first'], '2026-11-27T12#');
  assert.ok(queries.every(query => query.ExpressionAttributeValues[':site'] === 'prime-cae'));
});

test('AXIOPHYS combines both histories by country without copying or accumulating counters', async () => {
  const queries = [];
  const handler = createHandler({
    db: { send: async command => {
      assert.equal(command.constructor.name, 'QueryCommand');
      const input = command.input;
      queries.push(input);
      const site = input.ExpressionAttributeValues[':site'];
      if (!input.ExclusiveStartKey) {
        return {
          Items: [{ hourCountry: '2026-11-28T11#US', visits: site === 'axiophys' ? 3 : 4 }],
          LastEvaluatedKey: { site, hourCountry: '2026-11-28T11#US' }
        };
      }
      assert.equal(input.ExclusiveStartKey.site, site);
      return { Items: site === 'axiophys'
        ? [{ hourCountry: '2026-11-28T12#US', visits: 2 }, { hourCountry: '2026-11-28T12#CA', visits: 1 }]
        : [{ hourCountry: '2026-11-28T12#BE', visits: 2 }, { hourCountry: '2026-11-28T12#CN', visits: 1 }, { hourCountry: '2026-11-28T12#ZZ', visits: 1 }]
      };
    } },
    now: () => fixed
  });
  for (const period of ['day', 'week', 'month', 'quarter', 'year', 'year']) {
    const result = await handler(event('GET', '/stats', { queryStringParameters: { site: 'axiophys', period } }));
    assert.equal(result.statusCode, 200);
    const data = JSON.parse(result.body);
    assert.equal(data.period, period);
    assert.equal(data.total, 14);
    assert.equal(data.countries, 4);
    assert.deepEqual(data.locations, [
      { code: 'US', visits: 9 }, { code: 'BE', visits: 2 },
      { code: 'CA', visits: 1 }, { code: 'CN', visits: 1 }, { code: 'ZZ', visits: 1 }
    ]);
  }
  assert.equal(queries.length, 24);
});

test('a missing history fails the request instead of showing an incomplete combined total', async () => {
  const handler = createHandler({ db: { send: async command => {
    if (command.input.ExpressionAttributeValues[':site'] === 'prime-cae') throw Error('Read unavailable');
    return { Items: [{ hourCountry: '2026-11-28T12#US', visits: 1 }] };
  } }, now: () => fixed });
  await assert.rejects(handler(event('GET', '/stats', { queryStringParameters: { site: 'axiophys' } })), /Read unavailable/);
});

test('unknown locations count as visits but not countries', () => {
  const data = summarize([{ hourCountry: '2026-11-28T12#ZZ', visits: 2 }], 'week', fixed);
  assert.equal(data.total, 2);
  assert.equal(data.countries, 0);
});
