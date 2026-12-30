import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { handlers } from '../handlers.js';

const SITE = 'https://map.test',
  BOXES = { elm: 'Jobs@Elm.test', 'elm-branch': 'jobs@elm.test', gone: 'Old@gone.test' };
let db, api, schema, down;
before(async () => {
  schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  db = new PGlite();
  await db.exec(schema);
  const query = async (text, values) => {
    if (down) throw new Error('no database');
    return (await db.query(text, values)).rows;
  };
  api = handlers(query, BOXES, undefined, { dead: ['old@gone.test'] });
});
let ip = 0;
const ask = async (cookie, route, method, body, search = '') => {
  const r = await api[route][method](
    new Request(`${SITE}/api/${route}${search}`, {
      method,
      body: body instanceof FormData ? body : body && JSON.stringify(body),
      headers: { host: 'map.test', origin: SITE, 'x-real-ip': `10.2.0.${++ip}`, cookie },
    }),
  );
  return {
    status: r.status,
    body: await r.json().catch(() => null),
    cookie: r.headers.get('set-cookie')?.split(';')[0],
  };
};
const join = async email => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ email, password: 'secret1' })) form.set(k, v);
  form.set('cv', new Blob(['%PDF-1.7 a small test file']), 'CV.pdf');
  return (await ask('', 'account', 'POST', form)).cookie;
};
const look = async (cookie, slug) => (await ask(cookie, 'mailbox', 'GET', undefined, `?slug=${slug}`)).body,
  claim = (cookie, slug, again) => ask(cookie, 'mailbox', 'POST', { slug, again });

test('remembers a letter after its application was deleted, for every company with that address', async () => {
  const me = await join('one@example.com'),
    other = await join('two@example.com');
  assert.deepEqual((await claim(me, 'elm')).body, { first: true });
  await ask(me, 'applications', 'POST', { slug: 'elm', company: 'Elm', source: 'Email', email: 'Jobs@Elm.test' });
  await ask(me, 'applications', 'DELETE', { slug: 'elm' });
  for (const slug of ['elm', 'elm-branch']) {
    const { status, body } = await claim(me, slug);
    assert.deepEqual([status, body.error], [409, 'sent-before']);
    assert.match(body.sentOn, /^\d{4}-\d\d-\d\d$/);
    assert.equal((await look(me, slug)).sentOn, body.sentOn);
  }
  assert.deepEqual((await claim(me, 'elm-branch', true)).body, { first: false });
  assert.equal((await look(other, 'elm')).sentOn, '', 'what one person sent is not told to another');
});
test('lets only one of two pages be the first', async () => {
  const me = await join('three@example.com'),
    both = await Promise.all([claim(me, 'elm'), claim(me, 'elm')]);
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409]);
});
test('forgets a letter that did not leave, and only a new one', async () => {
  const me = await join('four@example.com');
  await claim(me, 'elm');
  await ask(me, 'mailbox', 'DELETE', { slug: 'elm' });
  assert.equal((await claim(me, 'elm')).status, 200);
  await db.query("update letters set kept_at = now() - interval '1 hour'");
  await ask(me, 'mailbox', 'DELETE', { slug: 'elm' });
  assert.equal((await claim(me, 'elm')).status, 409);
});
test('knows letters that were recorded by the phone, and those from before letters were kept', async () => {
  const me = await join('five@example.com'),
    record = (slug, source, email, sentOn) =>
      ask(me, 'applications', 'POST', { applications: [{ slug, company: slug, source, email, sentOn }] });
  await record('a', 'Email', 'JOBS@elm.test', '2026-12-20');
  await record('b', 'Email', 'jobs@elm.test', '2026-12-10');
  assert.equal((await look(me, 'elm')).sentOn, '2026-12-10');
  await db.query('delete from letters');
  await db.exec(schema);
  await db.exec(schema);
  assert.equal((await look(me, 'elm')).sentOn, '2026-12-10');
  await db.query('delete from letters');
  await db.query("update applications set source = 'Company site'");
  await db.exec(schema);
  assert.equal((await look(me, 'elm')).sentOn, '', 'an application on their site is not a letter');
});
test('never offers an address that returns letters', async () => {
  const me = await join('six@example.com');
  assert.deepEqual(await look(me, 'gone'), { to: null, sentOn: '' });
  assert.equal((await claim(me, 'gone', true)).status, 404);
  assert.equal((await claim(me, 'toString')).status, 404);
});
test('says it is down instead of letting a letter go, and refuses someone who is signed out', async () => {
  const me = await join('seven@example.com'),
    log = console.error;
  console.error = () => {};
  down = true;
  assert.equal((await claim(me, 'elm')).status, 503);
  down = false;
  console.error = log;
  assert.equal((await claim('', 'elm')).status, 401);
});
test('deletes what it remembers with the account', async () => {
  const me = await join('eight@example.com'),
    count = async () => (await db.query('select count(*)::int n from letters')).rows[0].n;
  const n = await count();
  await claim(me, 'elm');
  assert.equal(await count(), n + 1);
  await ask(me, 'account', 'DELETE');
  assert.equal(await count(), n);
});
