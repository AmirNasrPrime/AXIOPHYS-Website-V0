import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import maxmind from 'maxmind';

const PERIOD_HOURS = Object.freeze({ day: 24, week: 168, month: 720, quarter: 2160, year: 8760 });
const ORIGIN_SITE = Object.freeze({
  'https://axiophys.com': 'axiophys',
  'https://www.axiophys.com': 'axiophys',
  'https://prime-cae.com': 'prime-cae',
  'https://www.prime-cae.com': 'prime-cae'
});
const SITES = new Set(['axiophys', 'prime-cae']);
const BOT = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|uptimerobot|monitoring|preview|facebookexternalhit|twitterbot/i;
const HOUR_MS = 60 * 60 * 1000;
const RETENTION_SECONDS = 400 * 24 * 60 * 60;
const tableName = process.env.TABLE_NAME || 'axiophys-visitor-aggregates';
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
let readerPromise;

function header(event, name) {
  const headers = event.headers || {};
  return headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()] || '';
}

function response(statusCode, body) {
  return { statusCode, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' }, body: body === undefined ? '' : JSON.stringify(body) };
}

function hourKey(time) {
  return new Date(time).toISOString().slice(0, 13);
}

export function summarize(items, period, generatedAt) {
  const countries = new Map();
  for (const item of items) {
    const code = String(item.hourCountry || '').split('#')[1] || 'ZZ';
    const visits = Number(item.visits) || 0;
    if (visits > 0) countries.set(code, (countries.get(code) || 0) + visits);
  }
  const locations = [...countries].map(([code, visits]) => ({ code, visits }))
    .sort((a, b) => b.visits - a.visits || a.code.localeCompare(b.code));
  return {
    period,
    generatedAt: new Date(generatedAt).toISOString(),
    total: locations.reduce((sum, location) => sum + location.visits, 0),
    countries: locations.filter(location => location.code !== 'ZZ').length,
    locations
  };
}

export async function lookupCountry(ip) {
  if (!readerPromise) readerPromise = maxmind.open(process.env.MMDB_PATH || './dbip-country-lite.mmdb');
  try {
    const reader = await readerPromise;
    const code = reader.get(ip)?.country?.iso_code;
    return /^[A-Z]{2}$/.test(code || '') ? code : 'ZZ';
  } catch (error) {
    // Retry a transient database open failure on the next invocation.
    readerPromise = undefined;
    console.error('Country lookup unavailable:', error?.message || error);
    return 'ZZ';
  }
}

export function createHandler({ db = client, countryForIp = lookupCountry, now = () => Date.now() } = {}) {
  return async function handler(event) {
    const method = event.requestContext?.http?.method || event.httpMethod;
    const path = event.rawPath || event.path;
    if (method === 'POST' && path === '/visit') {
      const site = ORIGIN_SITE[header(event, 'origin')];
      if (!site) return response(403, { error: 'Origin not allowed' });
      const agent = header(event, 'user-agent');
      if (!agent || BOT.test(agent)) return response(204);
      const ip = event.requestContext?.http?.sourceIp;
      if (!ip) return response(204);
      const country = await countryForIp(ip);
      const stamp = now();
      await db.send(new UpdateCommand({
        TableName: tableName,
        Key: { site, hourCountry: `${hourKey(stamp)}#${country}` },
        UpdateExpression: 'SET expiresAt = if_not_exists(expiresAt, :expires) ADD visits :one',
        ExpressionAttributeValues: { ':expires': Math.floor(stamp / 1000) + RETENTION_SECONDS, ':one': 1 }
      }));
      return response(204);
    }

    if (method === 'GET' && path === '/stats') {
      const site = event.queryStringParameters?.site;
      const period = event.queryStringParameters?.period || 'week';
      if (!SITES.has(site) || !Object.hasOwn(PERIOD_HOURS, period)) return response(400, { error: 'Invalid site or period' });
      const stamp = now();
      const firstHour = hourKey(stamp - PERIOD_HOURS[period] * HOUR_MS);
      const lastHour = hourKey(stamp);
      // AXIOPHYS carries forward PRIME-CAE's history. Read each original
      // partition once rather than copying counters that could be added twice.
      const sources = site === 'axiophys' ? ['axiophys', 'prime-cae'] : [site];
      const groups = await Promise.all(sources.map(async source => {
        const items = [];
        let cursor;
        do {
          const result = await db.send(new QueryCommand({
            TableName: tableName,
            KeyConditionExpression: '#site = :site AND hourCountry BETWEEN :first AND :last',
            ExpressionAttributeValues: { ':site': source, ':first': `${firstHour}#`, ':last': `${lastHour}#~` },
            ProjectionExpression: 'hourCountry, #visits',
            ExpressionAttributeNames: { '#site': 'site', '#visits': 'visits' },
            ExclusiveStartKey: cursor
          }));
          items.push(...(result.Items || []));
          cursor = result.LastEvaluatedKey;
        } while (cursor);
        return items;
      }));
      return response(200, summarize(groups.flat(), period, stamp));
    }
    return response(404, { error: 'Not found' });
  };
}

export const handler = createHandler();
